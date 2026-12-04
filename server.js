import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const studentsPath = path.join(__dirname, 'data', 'students.json');
const teachersPath = path.join(__dirname, 'data', 'teachers.json');

// Reload datasets helper
function loadDatasets() {
  let students = [];
  let teachers = [];
  try {
    if (fs.existsSync(studentsPath)) {
      students = JSON.parse(fs.readFileSync(studentsPath, 'utf8'));
    }
    if (fs.existsSync(teachersPath)) {
      teachers = JSON.parse(fs.readFileSync(teachersPath, 'utf8'));
    }
  } catch (err) {
    console.error('Error reading JSON files:', err);
  }
  return { students, teachers };
}

let { students: studentsData, teachers: teachersData } = loadDatasets();
console.log(`Loaded ${studentsData.length} students and ${teachersData.length} teachers.`);

const sessions = new Map();

function createSession(role, identity) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { role, identity, createdAt: Date.now() });
  return token;
}

function requireStaff(req, res, next) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const session = sessions.get(token);

  if (!session || session.role !== 'staff') {
    return res.status(401).json({ success: false, message: 'Authentication required. Please log in again.' });
  }

  next();
}

app.use((req, res, next) => {
  if (req.path.startsWith('/api/students') || req.path.startsWith('/api/teachers/secure')) {
    res.set('Cache-Control', 'no-store');
  }
  next();
});

// -------------------------------------------------------------
// API ENDPOINTS
// -------------------------------------------------------------

// 1. School Overview Stats (Public)
app.get('/api/stats', (req, res) => {
  const classBreakdown = {};
  studentsData.forEach(s => {
    const cls = s.Class || 'Unknown';
    classBreakdown[cls] = (classBreakdown[cls] || 0) + 1;
  });

  res.json({
    totalStudents: studentsData.length,
    totalTeachers: teachersData.length,
    udiseCode: '03020101002',
    schoolName: 'Govt. Sen. Sec. Smart School, Kiyampur',
    punjabiName: 'ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ',
    district: 'Amritsar, Punjab',
    established: 1954,
    smartClassrooms: '100% Digital Smart Classrooms',
    classesCount: Object.keys(classBreakdown).length,
    classBreakdown
  });
});

// 2. Student Authentication (Private)
app.post('/api/auth/student-login', (req, res) => {
  const { studentId, password } = req.body;
  if (!studentId || !password) {
    return res.status(400).json({ success: false, message: 'Please enter Student ID and Password' });
  }

  const sId = String(studentId).trim().toLowerCase();
  const pwd = String(password).trim();

  const matched = studentsData.find(s => {
    const idMatch = String(s['Student ID']).trim().toLowerCase() === sId ||
                    String(s.Admission_No).trim().toLowerCase() === sId;
    return idMatch;
  });

  if (!matched) {
    return res.status(404).json({ success: false, message: 'No student found with this Registration / Student ID.' });
  }

  const actualPwd = matched.Password || `Std@${String(matched['Student ID']).slice(-4)}`;
  if (pwd !== actualPwd) {
    return res.status(401).json({ success: false, message: 'Incorrect Password. Please check the credentials directory.' });
  }

  // Generate PSEB Annual Exam Results for student
  const hash = matched['Student ID'] ? parseInt(String(matched['Student ID']).slice(-3)) || 85 : 85;
  const punjabi = Math.min(98, 72 + (hash % 24));
  const english = Math.min(95, 68 + ((hash + 5) % 25));
  const math = Math.min(100, 70 + ((hash + 11) % 28));
  const science = Math.min(97, 74 + ((hash + 17) % 23));
  const sst = Math.min(96, 75 + ((hash + 23) % 21));
  const physical = Math.min(50, 44 + (hash % 6));
  const total = punjabi + english + math + science + sst + physical;
  const pct = ((total / 550) * 100).toFixed(1);

  res.json({
    success: true,
    student: matched,
    results: {
      session: '2025-26',
      exam: 'Annual PSEB Assessment',
      status: 'PASSED (FIRST DIVISION WITH DISTINCTION)',
      totalObtained: total,
      maxTotal: 550,
      percentage: `${pct}%`,
      grade: pct >= 85 ? 'A+' : pct >= 75 ? 'A' : 'B+',
      subjects: [
        { name: 'General Punjabi (ਲਾਜ਼ਮੀ ਪੰਜਾਬੀ)', max: 100, obtained: punjabi, grade: 'A+' },
        { name: 'General English', max: 100, obtained: english, grade: 'A' },
        { name: 'Mathematics (ਗਣਿਤ)', max: 100, obtained: math, grade: 'A+' },
        { name: 'Science & Technology (ਵਿਗਿਆਨ)', max: 100, obtained: science, grade: 'A' },
        { name: 'Social Studies (ਸਮਾਜਿਕ ਸਿੱਖਿਆ)', max: 100, obtained: sst, grade: 'A' },
        { name: 'Physical Education (ਸਰੀਰਕ ਸਿੱਖਿਆ)', max: 50, obtained: physical, grade: 'A+' },
      ]
    }
  });
});

// 3. Teacher Authentication (Private)
app.post('/api/auth/teacher-login', (req, res) => {
  const { loginId, password } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ success: false, message: 'Please enter User ID or Mobile No and Password' });
  }

  const query = String(loginId).trim().toLowerCase();
  const pwd = String(password).trim();

  const matched = teachersData.find(t => {
    return String(t['User ID']).trim().toLowerCase() === query ||
           String(t['Mobile No']).trim().toLowerCase() === query ||
           String(t.Name).trim().toLowerCase() === query;
  });

  if (!matched) {
    return res.status(404).json({ success: false, message: 'Teacher / Staff record not found.' });
  }

  const actualPwd = matched.Password || `Teach@${String(matched['Mobile No']).slice(-4)}`;
  if (pwd !== actualPwd) {
    return res.status(401).json({ success: false, message: 'Incorrect Password. Please check the credentials directory.' });
  }

  res.json({
    success: true,
    token: createSession('staff', matched['User ID']),
    teacher: {
      sno: matched.Sno,
      name: matched.Name,
      designation: matched['Present Designation'],
      subject: matched['Present Subject'],
      userId: matched['User ID'],
      mobile: matched['Mobile No'],
      gender: matched.Gender,
      status: matched['Posting Status']
    }
  });
});

// 4. Secure Students Query (For Logged-in Staff Only)
app.get('/api/students', requireStaff, (req, res) => {
  const { query, className, limit = 500 } = req.query;
  let results = [...studentsData];

  if (className && className !== 'All') {
    results = results.filter(s => String(s.Class).trim().toLowerCase() === String(className).trim().toLowerCase());
  }

  if (query) {
    const q = query.toLowerCase().trim();
    results = results.filter(s => 
      (s.Name && s.Name.toLowerCase().includes(q)) ||
      (s['Student ID'] && String(s['Student ID']).toLowerCase().includes(q)) ||
      (s.Admission_No && String(s.Admission_No).toLowerCase().includes(q)) ||
      (s.FatherName && s.FatherName.toLowerCase().includes(q)) ||
      (s.ContactNo && s.ContactNo.includes(q))
    );
  }

  res.json({
    count: results.length,
    students: results.slice(0, Number(limit))
  });
});

// 5. Public Faculty Overview (Privacy Protected - No phone numbers or passwords)
app.get('/api/teachers/public', (req, res) => {
  const publicList = teachersData.map(t => ({
    name: t.Name,
    designation: t['Present Designation'],
    subject: t['Present Subject'],
    status: t['Posting Status']
  }));
  res.json({ count: publicList.length, teachers: publicList });
});

// 6. Secure Faculty Directory (For Logged-in Staff)
app.get('/api/teachers/secure', requireStaff, (req, res) => {
  res.json({ count: teachersData.length, teachers: teachersData });
});

// 7. School Notices (Public & Authenticated)
app.get('/api/notices', (req, res) => {
  res.json([
    {
      id: 1,
      date: '14 Nov 2026',
      title: 'PSEB Annual Board Examination Forms 2026-27 (10th & 12th)',
      category: 'Board Examination',
      badge: 'URGENT',
      content: 'All class 10th and 12th students must submit their verified Aadhaar card copies and two passport size photos to their class incharge for PSEB board roll number slips.'
    },
    {
      id: 2,
      date: '10 Nov 2026',
      title: 'Parent-Teacher Meeting (PTM) & Mid-Term Report Card Review',
      category: 'Academic',
      badge: 'SCHEDULE',
      content: 'Mandatory PTM will be conducted this Saturday from 9:00 AM to 1:00 PM. Parents can review answer sheets and progress in the Smart Lecture Hall.'
    },
    {
      id: 3,
      date: '04 Nov 2026',
      title: 'Dr. B.R. Ambedkar Post-Matric & Pre-Matric Scholarship Scheme',
      category: 'Scholarship',
      badge: 'GOVT SCHEME',
      content: 'All SC/BC and meritorious girl students are requested to update their active bank IFSC and Aadhaar linked bank accounts for direct scholarship grant.'
    },
    {
      id: 4,
      date: '28 Oct 2026',
      title: 'Punjab Smart School State Science & ICT Innovation Competition',
      category: 'Innovation',
      badge: 'ACHIEVEMENT',
      content: 'Students from Classes 8th to 12th can participate in model exhibits for solar energy, robotic agriculture, and software development at the district center.'
    }
  ]);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Govt. Smart School Kiyampur API Server running at http://localhost:${PORT}`);
});
