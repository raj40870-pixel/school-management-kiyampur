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
const attendancePath = path.join(__dirname, 'data', 'attendance.json');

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
    return res.status(401).json({ success: false, message: 'Please sign in again.' });
  }

  req.staffSession = session;
  next();
}

function requireStudent(req, res, next) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const session = sessions.get(token);

  if (!session || session.role !== 'student') {
    return res.status(401).json({ success: false, message: 'Please log in to continue.' });
  }

  req.studentSession = session;
  next();
}

function getStudentProfile(student) {
  return {
    Sno: student.Sno,
    'Student ID': student['Student ID'],
    Name: student.Name,
    FatherName: student.FatherName,
    MotherName: student.MotherName,
    DOB: student.DOB,
    Gender: student.Gender,
    Class: student.Class,
    Section: student.Section,
    Stream: student.Stream,
    CasteCategory_Name: student.CasteCategory_Name,
    Medium_Name: student.Medium_Name,
    Admission_No: student.Admission_No,
    Admission_Date: student.Admission_Date,
    Cur_Address: student.Cur_Address,
    ContactNo: student.ContactNo
  };
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsedDate = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
}

function saveAttendance() {
  const temporaryPath = `${attendancePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(attendanceData, null, 2));
  fs.renameSync(temporaryPath, attendancePath);
}

let attendanceData = {};
try {
  if (fs.existsSync(attendancePath)) {
    attendanceData = JSON.parse(fs.readFileSync(attendancePath, 'utf8'));
  }
} catch (err) {
  console.error('Error reading attendance records:', err);
  throw err;
}

app.use((req, res, next) => {
  if (req.path.startsWith('/api/students') || req.path.startsWith('/api/teachers/secure') || req.path.startsWith('/api/attendance')) {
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
    district: 'Amritsar, Punjab',
    established: 1954,
    smartClassrooms: '100% Digital Smart Classrooms',
    classesCount: Object.keys(classBreakdown).length,
    classBreakdown
  });
});

// 2. Student Authentication (Private)
app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ success: false, message: 'Enter your school ID and password.' });
  }

  const query = String(identifier).trim().toLowerCase();
  const pwd = String(password).trim();
  const student = studentsData.find(record =>
    String(record['Student ID']).trim().toLowerCase() === query ||
    String(record.Admission_No).trim().toLowerCase() === query
  );
  const teacher = teachersData.find(record =>
    String(record['User ID']).trim().toLowerCase() === query ||
    String(record['Mobile No']).trim().toLowerCase() === query ||
    String(record.Name).trim().toLowerCase() === query
  );
  const studentAuthenticated = Boolean(student && String(student.Password || '') === pwd);
  const teacherAuthenticated = Boolean(teacher && String(teacher.Password || '') === pwd);

  if (studentAuthenticated === teacherAuthenticated) {
    return res.status(401).json({ success: false, message: 'ID or password is incorrect. Please try again.' });
  }

  if (studentAuthenticated) {
    return res.json({
      success: true,
      role: 'student',
      token: createSession('student', student['Student ID']),
      profile: getStudentProfile(student)
    });
  }

  res.json({
    success: true,
    role: 'teacher',
    token: createSession('staff', teacher['User ID']),
    profile: {
      name: teacher.Name,
      designation: teacher['Present Designation'],
      subject: teacher['Present Subject'],
      userId: teacher['User ID']
    }
  });
});

app.post('/api/auth/student-login', (req, res) => {
  const { studentId, password } = req.body;
  if (!studentId || !password) {
    return res.status(400).json({ success: false, message: 'Enter your student ID and password.' });
  }

  const sId = String(studentId).trim().toLowerCase();
  const pwd = String(password).trim();

  const matched = studentsData.find(s => {
    const idMatch = String(s['Student ID']).trim().toLowerCase() === sId ||
                    String(s.Admission_No).trim().toLowerCase() === sId;
    return idMatch;
  });

  if (!matched) {
    return res.status(404).json({ success: false, message: 'No student record was found for this ID.' });
  }

  const actualPwd = String(matched.Password || '');
  if (pwd !== actualPwd) {
    return res.status(401).json({ success: false, message: 'Password is incorrect. Please try again.' });
  }

  res.json({
    success: true,
    student: getStudentProfile(matched),
    results: null
  });
});

// 3. Teacher Authentication (Private)
app.post('/api/auth/teacher-login', (req, res) => {
  const { loginId, password } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ success: false, message: 'Enter your teacher ID or mobile number and password.' });
  }

  const query = String(loginId).trim().toLowerCase();
  const pwd = String(password).trim();

  const matched = teachersData.find(t => {
    return String(t['User ID']).trim().toLowerCase() === query ||
           String(t['Mobile No']).trim().toLowerCase() === query ||
           String(t.Name).trim().toLowerCase() === query;
  });

  if (!matched) {
    return res.status(404).json({ success: false, message: 'No teacher or staff record was found.' });
  }

  const actualPwd = String(matched.Password || '');
  if (pwd !== actualPwd) {
    return res.status(401).json({ success: false, message: 'Password is incorrect. Please try again.' });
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
    const q = String(query).toLowerCase().trim();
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
    students: results.slice(0, Math.min(500, Math.max(1, Number(limit) || 500))).map(getStudentProfile)
  });
});

app.get('/api/attendance', requireStaff, (req, res) => {
  const { date, className = 'All' } = req.query;
  if (!isValidDate(date)) {
    return res.status(400).json({ success: false, message: 'Enter a valid date (YYYY-MM-DD).' });
  }

  const dayRecords = attendanceData[date] || {};
  const records = className === 'All'
    ? Object.assign({}, ...Object.values(dayRecords))
    : dayRecords[className] || {};
  res.json({ date, className, records });
});

app.get('/api/student/attendance', requireStudent, (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) {
    return res.status(400).json({ success: false, message: 'Enter a valid date (YYYY-MM-DD).' });
  }

  const student = studentsData.find(record =>
    String(record['Student ID']) === String(req.studentSession.identity)
  );
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student record could not be found.' });
  }

  const status = attendanceData[date]?.[String(student.Class)]?.[String(student['Student ID'])] || null;
  res.json({ date, status });
});

app.put('/api/attendance', requireStaff, (req, res) => {
  const { date, className, records } = req.body;
  if (!isValidDate(date) || typeof className !== 'string' || !Array.isArray(records)) {
    return res.status(400).json({ success: false, message: 'Date, class, and attendance records are required.' });
  }

  const studentsInClass = new Set(
    studentsData
      .filter(student => String(student.Class).trim() === className)
      .map(student => String(student['Student ID']))
  );
  if (!studentsInClass.size) {
    return res.status(400).json({ success: false, message: 'Select a valid class.' });
  }

  const nextRecords = {};
  for (const record of records) {
    const studentId = String(record.studentId || '');
    if (!studentsInClass.has(studentId) || !['Present', 'Absent', 'Leave'].includes(record.status) || nextRecords[studentId]) {
      return res.status(400).json({ success: false, message: 'Attendance contains an invalid or duplicate student record.' });
    }
    nextRecords[studentId] = record.status;
  }

  attendanceData[date] = attendanceData[date] || {};
  attendanceData[date][className] = nextRecords;
  try {
    saveAttendance();
  } catch (err) {
    console.error('Error saving attendance records:', err);
    return res.status(500).json({ success: false, message: 'Attendance could not be saved. Please try again.' });
  }

  res.json({
    success: true,
    date,
    className,
    markedCount: Object.keys(nextRecords).length,
    records: nextRecords,
    updatedBy: req.staffSession.identity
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
  const teachers = teachersData.map(teacher => {
    const { Password, ...profile } = teacher;
    return profile;
  });
  res.json({ count: teachers.length, teachers });
});

// 7. School Notices (Public & Authenticated)
app.get('/api/notices', (req, res) => {
  res.json([
    {
      id: 1,
      date: 'Sample',
      title: 'PSEB annual board examination forms 2026–27 (Classes 10 and 12)',
      category: 'Board examinations',
      badge: 'Sample',
      content: 'Students in Classes 10 and 12 should submit examination forms and required documents to their class in-charge.'
    },
    {
      id: 2,
      date: 'Sample',
      title: 'Parent-teacher meeting and student progress discussions',
      category: 'Academic',
      badge: 'Sample',
      content: 'Check the latest school notice for the date and time of the parent-teacher meeting.'
    },
    {
      id: 3,
      date: 'Sample',
      title: 'Scholarship application information',
      category: 'Scholarships',
      badge: 'Sample',
      content: 'Contact the school office for scholarship eligibility, application deadlines, and required documents.'
    },
    {
      id: 4,
      date: 'Sample',
      title: 'Student activities in science and technology',
      category: 'Activities',
      badge: 'Sample',
      content: 'Contact your class teacher for activities related to science, technology, and innovation.'
    }
  ]);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Govt. Smart School Kiyampur API Server running at http://localhost:${PORT}`);
});
