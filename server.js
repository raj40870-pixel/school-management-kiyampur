import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const studentsPath = path.join(__dirname, 'data', 'students.json');
const teachersPath = path.join(__dirname, 'data', 'teachers.json');

// In-memory data cache
let studentsData = [];
let teachersData = [];

try {
  if (fs.existsSync(studentsPath)) {
    studentsData = JSON.parse(fs.readFileSync(studentsPath, 'utf8'));
    console.log(`Loaded ${studentsData.length} students from database.`);
  }
  if (fs.existsSync(teachersPath)) {
    teachersData = JSON.parse(fs.readFileSync(teachersPath, 'utf8'));
    console.log(`Loaded ${teachersData.length} teachers from database.`);
  }
} catch (err) {
  console.error('Error loading initial data:', err);
}

// -------------------------------------------------------------
// API ENDPOINTS
// -------------------------------------------------------------

// 1. School Stats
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
    classesCount: Object.keys(classBreakdown).length,
    classBreakdown
  });
});

// 2. Get Students (with query, class, section filtering)
app.get('/api/students', (req, res) => {
  const { query, className, limit = 100 } = req.query;
  let results = [...studentsData];

  if (className && className !== 'All') {
    results = results.filter(s => String(s.Class).trim() === String(className).trim());
  }

  if (query) {
    const q = query.toLowerCase().trim();
    results = results.filter(s => 
      (s.Name && s.Name.toLowerCase().includes(q)) ||
      (s['Student ID'] && String(s['Student ID']).toLowerCase().includes(q)) ||
      (s.Admission_No && String(s.Admission_No).toLowerCase().includes(q)) ||
      (s.FatherName && s.FatherName.toLowerCase().includes(q))
    );
  }

  res.json({
    count: results.length,
    students: results.slice(0, Number(limit))
  });
});

// 3. Get Student Result by ID / Roll No
app.get('/api/students/result/:id', (req, res) => {
  const { id } = req.params;
  const q = id.trim().toLowerCase();

  const student = studentsData.find(s => 
    (s['Student ID'] && String(s['Student ID']).toLowerCase() === q) ||
    (s.Admission_No && String(s.Admission_No).toLowerCase() === q) ||
    (s.Roll_No && String(s.Roll_No).toLowerCase() === q)
  );

  if (!student) {
    return res.status(404).json({ error: 'Student record not found' });
  }

  // Realistic mock marks calculation based on student ID for demo
  const hash = student['Student ID'] ? parseInt(student['Student ID'].slice(-3)) || 85 : 85;
  const punjabi = Math.min(98, 70 + (hash % 26));
  const english = Math.min(95, 65 + ((hash + 5) % 28));
  const math = Math.min(100, 68 + ((hash + 12) % 31));
  const science = Math.min(97, 72 + ((hash + 17) % 25));
  const sst = Math.min(96, 74 + ((hash + 21) % 23));
  const physical = Math.min(50, 42 + (hash % 8));

  const totalObtained = punjabi + english + math + science + sst + physical;
  const maxTotal = 550;
  const percentage = ((totalObtained / maxTotal) * 100).toFixed(1);
  const grade = percentage >= 85 ? 'A+' : percentage >= 75 ? 'A' : percentage >= 60 ? 'B+' : 'B';

  res.json({
    student,
    academicSession: '2025-26',
    examType: 'Annual Examination',
    subjects: [
      { name: 'General Punjabi', max: 100, obtained: punjabi, grade: 'A+' },
      { name: 'General English', max: 100, obtained: english, grade: 'A' },
      { name: 'Mathematics', max: 100, obtained: math, grade: 'A+' },
      { name: 'Science & Tech', max: 100, obtained: science, grade: 'A' },
      { name: 'Social Studies', max: 100, obtained: sst, grade: 'A' },
      { name: 'Physical Education', max: 50, obtained: physical, grade: 'A+' },
    ],
    totalMarks: maxTotal,
    obtainedMarks: totalObtained,
    percentage: `${percentage}%`,
    finalGrade: grade,
    status: 'PROMOTED / PASS'
  });
});

// 4. Update Student Marks (Teacher Workstation)
app.post('/api/students/update-marks', (req, res) => {
  const { studentId, subject, marks } = req.body;
  // Simulating live database update
  res.json({
    success: true,
    message: `Marks updated successfully for Student ID ${studentId}: ${subject} = ${marks}`,
    timestamp: new Date().toISOString()
  });
});

// 5. Get Teachers Roster
app.get('/api/teachers', (req, res) => {
  const { query } = req.query;
  let results = [...teachersData];

  if (query) {
    const q = query.toLowerCase().trim();
    results = results.filter(t => 
      (t.Name && t.Name.toLowerCase().includes(q)) ||
      (t['Present Subject'] && t['Present Subject'].toLowerCase().includes(q)) ||
      (t['Present Designation'] && t['Present Designation'].toLowerCase().includes(q)) ||
      (t['User ID'] && String(t['User ID']).includes(q))
    );
  }

  res.json({
    count: results.length,
    teachers: results
  });
});

// 6. Notices
app.get('/api/notices', (req, res) => {
  res.json([
    {
      id: 1,
      date: '12 Nov 2026',
      title: 'Annual Board Examination Registration Form (Classes 10th & 12th)',
      category: 'Examination',
      badge: 'URGENT',
      content: 'All students of class 10th and 12th must submit their PSEB board examination verification forms to their class incharges by 20th November.'
    },
    {
      id: 2,
      date: '10 Nov 2026',
      title: 'Parent-Teacher Meeting (PTM) Schedule for Session 2025-26',
      category: 'Academic',
      badge: 'NOTICE',
      content: 'A comprehensive PTM will be held on Saturday from 9:30 AM to 1:00 PM to discuss mid-term academic performance and attendance.'
    },
    {
      id: 3,
      date: '05 Nov 2026',
      title: 'Dr. B.R. Ambedkar Post-Matric Scholarship Portal Now Open',
      category: 'Scholarship',
      badge: 'SCHOLARSHIP',
      content: 'Eligible SC/OBC students can submit their online scholarship application forms with verified bank passbook and Aadhaar copy.'
    },
    {
      id: 4,
      date: '01 Nov 2026',
      title: 'State Inter-School Athletics & Volleyball Championship',
      category: 'Sports',
      badge: 'SPORTS',
      content: 'Trials for school volleyball and 400m race teams will be conducted on the school sports ground at 3:30 PM daily.'
    }
  ]);
});

app.listen(PORT, () => {
  console.log(`Backend Server running at http://localhost:${PORT}`);
});
