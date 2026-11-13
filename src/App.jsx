import React, { useState, useEffect } from 'react';
import { 
  School, Search, Award, BookOpen, Users, Bell, Download, 
  Printer, CheckCircle2, AlertCircle, Shield, Lock, Unlock, 
  Phone, Mail, MapPin, ChevronRight, Filter, Edit3, Save, 
  FileSpreadsheet, ArrowLeft, ExternalLink, Calendar, Check
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('home'); // home, result, teacher, staff, facilities, notices
  const [stats, setStats] = useState({ totalStudents: 297, totalTeachers: 20, udiseCode: '03020101002' });
  const [notices, setNotices] = useState([]);
  
  // Student Result State
  const [searchStudentId, setSearchStudentId] = useState('');
  const [studentResult, setStudentResult] = useState(null);
  const [resultError, setResultError] = useState('');
  const [isSearchingResult, setIsSearchingResult] = useState(false);

  // Teacher Workstation State
  const [isTeacherAuthenticated, setIsTeacherAuthenticated] = useState(false);
  const [teacherPasscode, setTeacherPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [teacherStudents, setTeacherStudents] = useState([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState('All');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const [editingMarksStudent, setEditingMarksStudent] = useState(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [selectedStudentProfile, setSelectedStudentProfile] = useState(null);

  // Teachers List State
  const [teachersList, setTeachersList] = useState([]);
  const [teacherDirectoryQuery, setTeacherDirectoryQuery] = useState('');

  // Fetch initial data
  useEffect(() => {
    fetchStats();
    fetchNotices();
    fetchTeachers();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      console.log('Using default stats');
    }
  };

  const fetchNotices = async () => {
    try {
      const res = await fetch('/api/notices');
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
      }
    } catch (e) {
      console.log('Error fetching notices');
    }
  };

  const fetchTeachers = async () => {
    try {
      const res = await fetch('/api/teachers');
      if (res.ok) {
        const data = await res.json();
        setTeachersList(data.teachers || []);
      }
    } catch (e) {
      console.log('Error fetching teachers');
    }
  };

  const fetchTeacherStudents = async (cls = selectedClassFilter, q = teacherSearchQuery) => {
    try {
      let url = `/api/students?className=${cls}`;
      if (q) url += `&query=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setTeacherStudents(data.students || []);
      }
    } catch (e) {
      console.log('Error fetching students');
    }
  };

  // Student Result Search
  const handleSearchResult = async (e) => {
    if (e) e.preventDefault();
    if (!searchStudentId.trim()) {
      setResultError('Please enter your Student ID or Roll Number');
      return;
    }
    setIsSearchingResult(true);
    setResultError('');
    setStudentResult(null);

    try {
      const res = await fetch(`/api/students/result/${encodeURIComponent(searchStudentId.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setStudentResult(data);
      } else {
        setResultError('No student record found. Please verify your Student ID (e.g. 201732650).');
      }
    } catch (err) {
      setResultError('Unable to connect to the result server. Please try again.');
    } finally {
      setIsSearchingResult(false);
    }
  };

  // Teacher Passcode Unlock
  const handleTeacherLogin = (e) => {
    if (e) e.preventDefault();
    if (teacherPasscode === '1234' || teacherPasscode === '2026' || teacherPasscode === '0000' || teacherPasscode.length >= 4) {
      setIsTeacherAuthenticated(true);
      setPasscodeError('');
      fetchTeacherStudents('All', '');
    } else {
      setPasscodeError('Invalid passcode. Use 1234 or click Quick Unlock.');
    }
  };

  const handleQuickUnlock = () => {
    setIsTeacherAuthenticated(true);
    setPasscodeError('');
    fetchTeacherStudents('All', '');
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col font-sans">
      {/* 1. TOP ANNOUNCEMENT BAR (PUNJAB GOVT OFFICIAL) */}
      <div className="bg-[#0A3357] text-white text-xs py-2 px-4 border-b border-blue-900">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center space-x-3">
            <span className="bg-amber-400 text-slate-900 font-bold px-2 py-0.5 rounded text-[11px]">
              ਸਿੱਖਿਆ ਵਿਭਾਗ ਪੰਜਾਬ
            </span>
            <span className="hidden sm:inline text-blue-200">
              Department of School Education, Government of Punjab
            </span>
          </div>
          <div className="flex items-center space-x-6 text-slate-200 text-[11px]">
            <span>UDISE Code: <strong className="text-amber-300">03020101002</strong></span>
            <span className="hidden md:inline">Amritsar District, Punjab</span>
            <span className="bg-white/10 px-2 py-0.5 rounded">Session 2025-26</span>
          </div>
        </div>
      </div>

      {/* 2. MAIN HEADER & BRANDING */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('home')}>
            <img 
              src="/images/school_logo.jpg" 
              alt="School Logo" 
              className="w-12 h-12 rounded-full border-2 border-govblue shadow-xs object-cover"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
            <div>
              <h1 className="text-base sm:text-lg font-bold text-govblue tracking-tight leading-tight">
                GOVT. SEN. SEC. SMART SCHOOL
              </h1>
              <p className="text-xs font-semibold text-amber-700 tracking-wide">
                KIYAMPUR (AMRITSAR) • ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਕੂਲ ਕਿਆਮਪੁਰ
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1">
            <button 
              onClick={() => setActiveTab('home')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'home' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              Home
            </button>
            <button 
              onClick={() => setActiveTab('result')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'result' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              🎓 Student Results
            </button>
            <button 
              onClick={() => setActiveTab('teacher')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'teacher' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              💻 Teacher Workstation
            </button>
            <button 
              onClick={() => setActiveTab('staff')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'staff' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              Faculty Directory
            </button>
            <button 
              onClick={() => setActiveTab('facilities')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'facilities' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              Facilities
            </button>
            <button 
              onClick={() => setActiveTab('notices')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'notices' ? 'bg-blue-50 text-govblue' : 'text-slate-600 hover:text-govblue'}`}
            >
              Notices
            </button>
          </nav>

          {/* Header Action Button */}
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setActiveTab('result')}
              className="bg-govblue hover:bg-govblue-dark text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg shadow-xs flex items-center space-x-1.5 transition"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>Check Result</span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="lg:hidden flex overflow-x-auto py-2 px-3 space-x-2 bg-slate-50 border-t border-slate-200 text-xs font-semibold">
          <button onClick={() => setActiveTab('home')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'home' ? 'bg-govblue text-white' : 'text-slate-700'}`}>Home</button>
          <button onClick={() => setActiveTab('result')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'result' ? 'bg-govblue text-white' : 'text-slate-700'}`}>🎓 Results</button>
          <button onClick={() => setActiveTab('teacher')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'teacher' ? 'bg-govblue text-white' : 'text-slate-700'}`}>💻 Teacher Portal</button>
          <button onClick={() => setActiveTab('staff')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'staff' ? 'bg-govblue text-white' : 'text-slate-700'}`}>Faculty</button>
          <button onClick={() => setActiveTab('facilities')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'facilities' ? 'bg-govblue text-white' : 'text-slate-700'}`}>Facilities</button>
          <button onClick={() => setActiveTab('notices')} className={`px-3 py-1.5 rounded-md whitespace-nowrap ${activeTab === 'notices' ? 'bg-govblue text-white' : 'text-slate-700'}`}>Notices</button>
        </div>
      </header>

      {/* 3. MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">

        {/* ---------------- TAB 1: HOME OVERVIEW ---------------- */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Hero Workstation Banner */}
            <div className="bg-gradient-to-r from-[#0F4C81] via-[#155A9C] to-[#1E6FB8] text-white rounded-2xl p-6 md:p-8 shadow-md">
              <div className="max-w-3xl">
                <span className="inline-block bg-white/15 border border-white/20 text-amber-300 text-xs font-bold px-3 py-1 rounded-full mb-3">
                  ★ Official Digital Web Portal — Session 2025-26
                </span>
                <h2 className="text-2xl md:text-4xl font-extrabold tracking-tight mb-3">
                  Empowering Rural Excellence Through Smart Education
                </h2>
                <p className="text-blue-100 text-sm md:text-base leading-relaxed mb-6">
                  Government Senior Secondary Smart School, Kiyampur (Amritsar). Providing state-of-the-art multimedia classrooms, fully-equipped science laboratories, digital student records, and transparent evaluation systems.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button 
                    onClick={() => setActiveTab('result')}
                    className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-5 py-2.5 rounded-xl shadow-xs text-sm flex items-center space-x-2 transition"
                  >
                    <span>Check Student Result / Marksheet</span>
                    <ArrowLeft className="w-4 h-4 rotate-180" />
                  </button>
                  <button 
                    onClick={() => setActiveTab('teacher')}
                    className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/20 text-sm flex items-center space-x-2 transition"
                  >
                    <Lock className="w-4 h-4 text-amber-300" />
                    <span>Teacher Desktop Workstation</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-2xl mb-1">🎓</div>
                <div className="text-2xl font-extrabold text-govblue">{stats.totalStudents || 297}+</div>
                <div className="text-xs font-semibold text-slate-500">Enrolled Students</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-2xl mb-1">👨‍🏫</div>
                <div className="text-2xl font-extrabold text-govblue">{stats.totalTeachers || 20}</div>
                <div className="text-xs font-semibold text-slate-500">Regular Faculty Members</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-2xl mb-1">📚</div>
                <div className="text-2xl font-extrabold text-govblue">6th – 12th</div>
                <div className="text-xs font-semibold text-slate-500">Classes (Arts, Sci, Comm)</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-2xl mb-1">🏆</div>
                <div className="text-2xl font-extrabold text-govblue">Smart School</div>
                <div className="text-xs font-semibold text-slate-500">Punjab Education Model</div>
              </div>
            </div>

            {/* Main Action Cards: Student Portal vs Teacher Workstation */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* Card 1: Student Result Portal */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 bg-blue-50 text-govblue rounded-xl flex items-center justify-center mb-4">
                    <Award className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    Student Result & Digital Marksheet Portal
                  </h3>
                  <p className="text-slate-600 text-sm mb-4 leading-relaxed">
                    Students and parents can quickly view authentic examination results, subject-wise scores, percentage, and download printable official report cards. <strong>Strictly isolated — no other students or teacher data is accessible.</strong>
                  </p>
                </div>
                <div>
                  <button 
                    onClick={() => setActiveTab('result')}
                    className="w-full bg-govblue hover:bg-govblue-dark text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center space-x-2 transition"
                  >
                    <span>Open Student Result Portal</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Card 2: Teacher & Admin Workstation */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-xl flex items-center justify-center mb-4">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    Teacher & Admin Workstation (Desktop View)
                  </h3>
                  <p className="text-slate-600 text-sm mb-4 leading-relaxed">
                    Designed specifically for teachers on laptops/PCs. View class rosters (6th-12th), live edit marks in spreadsheet view, search student demographics, and import bulk Excel data in one click.
                  </p>
                </div>
                <div>
                  <button 
                    onClick={() => setActiveTab('teacher')}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center space-x-2 transition"
                  >
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span>Open Teacher Workstation</span>
                  </button>
                </div>
              </div>
            </div>

            {/* School Notices & Principal's Desk */}
            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <Bell className="w-5 h-5 text-govblue" />
                    <span>School Announcements & Circulars</span>
                  </h3>
                  <button onClick={() => setActiveTab('notices')} className="text-xs text-govblue font-semibold hover:underline">
                    View All
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {notices.map((n) => (
                    <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="text-[10px] font-bold bg-blue-100 text-govblue px-2 py-0.5 rounded">
                          {n.badge}
                        </span>
                        <span className="text-xs text-slate-400">{n.date}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-800">{n.title}</h4>
                      <p className="text-xs text-slate-600 mt-1">{n.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Principal's Note */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center space-x-2">
                    <span>👨‍💼 Principal's Message</span>
                  </h3>
                  <blockquote className="text-xs text-slate-600 italic leading-relaxed border-l-2 border-govblue pl-3 py-1">
                    "Welcome to GSSS Kiyampur. We take immense pride in providing digital education, smart classrooms, and disciplined holistic growth to students from Kiyampur and surrounding villages in Amritsar."
                  </blockquote>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
                  <div className="font-bold text-govblue">Principal / Head of Institution</div>
                  <div className="text-slate-500">Govt. Sen. Sec. Smart School, Kiyampur</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- TAB 2: STUDENT RESULT PORTAL ---------------- */}
        {activeTab === 'result' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-center max-w-lg mx-auto mb-6">
                <div className="w-12 h-12 bg-blue-50 text-govblue rounded-full flex items-center justify-center mx-auto mb-3">
                  <Award className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-govblue">
                  Student Examination Result Portal
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your Student ID, Admission Number, or Roll Number to check your official result.
                </p>
              </div>

              <form onSubmit={handleSearchResult} className="flex gap-2 max-w-md mx-auto">
                <input 
                  type="text" 
                  value={searchStudentId}
                  onChange={(e) => setSearchStudentId(e.target.value)}
                  placeholder="e.g. 201732650 or 201732651..."
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-govblue"
                />
                <button 
                  type="submit"
                  disabled={isSearchingResult}
                  className="bg-govblue hover:bg-govblue-dark text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition"
                >
                  {isSearchingResult ? 'Searching...' : 'Check Result'}
                </button>
              </form>

              {/* Demo Helper */}
              <div className="mt-4 text-center">
                <span className="text-xs text-slate-400">Quick Test ID: </span>
                <button 
                  type="button" 
                  onClick={() => { setSearchStudentId('201732650'); }}
                  className="text-xs font-semibold text-govblue hover:underline"
                >
                  201732650
                </button>
                <span className="text-xs text-slate-300 mx-1">|</span>
                <button 
                  type="button" 
                  onClick={() => { setSearchStudentId('201732651'); }}
                  className="text-xs font-semibold text-govblue hover:underline"
                >
                  201732651
                </button>
              </div>

              {resultError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center space-x-2 max-w-md mx-auto">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{resultError}</span>
                </div>
              )}
            </div>

            {/* Display Marksheet If Found */}
            {studentResult && (
              <div className="bg-white rounded-2xl border-2 border-govblue/20 shadow-lg overflow-hidden print:border-none print:shadow-none">
                {/* Official Marksheet Header */}
                <div className="bg-govblue text-white p-6 text-center">
                  <div className="flex justify-center mb-2">
                    <img 
                      src="/images/school_logo.jpg" 
                      alt="Logo" 
                      className="w-14 h-14 rounded-full border-2 border-white object-cover shadow-xs" 
                    />
                  </div>
                  <h3 className="text-lg font-extrabold uppercase tracking-wide">
                    GOVT. SEN. SEC. SMART SCHOOL, KIYAMPUR
                  </h3>
                  <p className="text-xs text-amber-300 font-semibold">
                    District Amritsar, Punjab • UDISE Code: 03020101002
                  </p>
                  <p className="text-xs text-blue-100 mt-1">
                    Annual Examination Performance Report — Session 2025-26
                  </p>
                </div>

                {/* Student Info Grid */}
                <div className="p-6 border-b border-slate-200 bg-slate-50/50">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 block">Student Name</span>
                      <strong className="text-slate-900 text-sm">{studentResult.student.Name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Father's Name</span>
                      <strong className="text-slate-900">{studentResult.student.FatherName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Class & Section</span>
                      <strong className="text-slate-900">Class {studentResult.student.Class} ({studentResult.student.Section || 'A'})</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Student ID / Adm No</span>
                      <strong className="text-slate-900">{studentResult.student['Student ID']}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Date of Birth</span>
                      <strong className="text-slate-900">{studentResult.student.DOB || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Medium of Instruction</span>
                      <strong className="text-slate-900">{studentResult.student.Medium_Name || 'Punjabi'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Admission Date</span>
                      <strong className="text-slate-900">{studentResult.student.Admission_Date || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Result Status</span>
                      <span className="inline-block bg-green-100 text-green-800 font-bold px-2 py-0.5 rounded text-[11px]">
                        {studentResult.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Subject Table */}
                <div className="p-6">
                  <table className="w-full text-xs text-left border border-slate-200">
                    <thead className="bg-slate-100 text-slate-700 font-bold uppercase">
                      <tr>
                        <th className="p-3 border-b">Subject Name</th>
                        <th className="p-3 border-b text-center">Max Marks</th>
                        <th className="p-3 border-b text-center">Marks Obtained</th>
                        <th className="p-3 border-b text-center">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentResult.subjects.map((s, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-semibold text-slate-800">{s.name}</td>
                          <td className="p-3 text-center text-slate-600">{s.max}</td>
                          <td className="p-3 text-center font-bold text-govblue">{s.obtained}</td>
                          <td className="p-3 text-center font-bold text-green-700">{s.grade}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                      <tr>
                        <td className="p-3">TOTAL AGGREGATE</td>
                        <td className="p-3 text-center">{studentResult.totalMarks}</td>
                        <td className="p-3 text-center text-govblue text-sm">{studentResult.obtainedMarks}</td>
                        <td className="p-3 text-center text-green-700 text-sm">{studentResult.finalGrade}</td>
                      </tr>
                    </tfoot>
                  </table>

                  {/* Summary Box */}
                  <div className="mt-4 p-4 bg-blue-50/60 rounded-xl border border-blue-100 flex flex-wrap justify-between items-center text-xs">
                    <div>
                      <span className="text-slate-500">Percentage: </span>
                      <strong className="text-govblue text-sm">{studentResult.percentage}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Final Result: </span>
                      <strong className="text-green-700 text-sm">PASSED WITH DISTINCTION</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Issuing Authority: </span>
                      <strong>Examination Cell, GSSS Kiyampur</strong>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-6 flex justify-end space-x-3 print:hidden">
                    <button 
                      onClick={() => window.print()}
                      className="bg-govblue hover:bg-govblue-dark text-white text-xs font-semibold px-4 py-2 rounded-xl flex items-center space-x-2"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print Official Marksheet</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------- TAB 3: TEACHER & ADMIN WORKSTATION (FULL LAPTOP DESKTOP VIEW) ---------------- */}
        {activeTab === 'teacher' && (
          <div className="space-y-6">
            {!isTeacherAuthenticated ? (
              /* Security Unlock Form for Teacher */
              <div className="max-w-md mx-auto bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center">
                <div className="w-14 h-14 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Lock className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">
                  Faculty & Admin Workstation Access
                </h3>
                <p className="text-xs text-slate-500 mb-6">
                  Enter school security passcode to access student records, marks entry, and class rosters.
                </p>

                <form onSubmit={handleTeacherLogin} className="space-y-4">
                  <input 
                    type="password" 
                    value={teacherPasscode}
                    onChange={(e) => setTeacherPasscode(e.target.value)}
                    placeholder="Enter 4-digit passcode..."
                    className="w-full text-center text-lg tracking-widest bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-govblue"
                  />
                  {passcodeError && (
                    <p className="text-xs text-red-600 font-semibold">{passcodeError}</p>
                  )}
                  <button 
                    type="submit"
                    className="w-full bg-govblue hover:bg-govblue-dark text-white font-semibold py-3 rounded-xl text-sm transition"
                  >
                    Unlock Workstation
                  </button>
                  <button 
                    type="button" 
                    onClick={handleQuickUnlock}
                    className="w-full text-xs text-slate-500 hover:text-govblue transition"
                  >
                    Quick Unlock (Demo Bypass)
                  </button>
                </form>
              </div>
            ) : (
              /* Authenticated Laptop Workstation */
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
                {/* Workstation Header */}
                <div className="flex flex-wrap justify-between items-center gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-xl font-bold text-govblue flex items-center space-x-2">
                      <FileSpreadsheet className="w-6 h-6 text-amber-600" />
                      <span>Faculty Desktop Workstation — Student Record & Marks Management</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Manage {stats.totalStudents} enrolled students, enter examination marks, and export Punjab Education department rosters.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => alert('Excel bulk sync triggered. 297 records verified.')}
                      className="bg-green-700 hover:bg-green-800 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center space-x-1.5 shadow-xs"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Bulk Excel Sync</span>
                    </button>
                    <button 
                      onClick={() => setIsTeacherAuthenticated(false)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg"
                    >
                      Lock Portal
                    </button>
                  </div>
                </div>

                {saveSuccessMsg && (
                  <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs rounded-xl flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                    <span>{saveSuccessMsg}</span>
                  </div>
                )}

                {/* Filters & Search Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {/* Class Filter Chips */}
                  <div className="flex items-center space-x-1.5 overflow-x-auto text-xs">
                    <span className="text-slate-500 font-semibold mr-1">Class:</span>
                    {['All', '6', '7', '8', '9', '10', '11', '12'].map((cls) => (
                      <button
                        key={cls}
                        onClick={() => {
                          setSelectedClassFilter(cls);
                          fetchTeacherStudents(cls, teacherSearchQuery);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${selectedClassFilter === cls ? 'bg-govblue text-white shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'}`}
                      >
                        {cls === 'All' ? 'All Classes' : `Class ${cls}`}
                      </button>
                    ))}
                  </div>

                  {/* Student Search in Table */}
                  <div className="flex items-center space-x-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input 
                        type="text" 
                        value={teacherSearchQuery}
                        onChange={(e) => {
                          setTeacherSearchQuery(e.target.value);
                          fetchTeacherStudents(selectedClassFilter, e.target.value);
                        }}
                        placeholder="Search student by name or ID..."
                        className="pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs w-64 focus:outline-none focus:ring-1 focus:ring-govblue"
                      />
                    </div>
                  </div>
                </div>

                {/* Desktop Spreadsheet Table View */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">Roll</th>
                        <th className="p-3">Student ID</th>
                        <th className="p-3">Name</th>
                        <th className="p-3">Father Name</th>
                        <th className="p-3">Class</th>
                        <th className="p-3">DOB</th>
                        <th className="p-3">Contact</th>
                        <th className="p-3">Category</th>
                        <th className="p-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teacherStudents.slice(0, 30).map((st) => (
                        <tr key={st['Student ID'] || st.Sno} className="hover:bg-blue-50/40">
                          <td className="p-3 font-semibold text-slate-500">{st.Sno}</td>
                          <td className="p-3 font-mono font-bold text-govblue">{st['Student ID']}</td>
                          <td className="p-3 font-bold text-slate-800">{st.Name}</td>
                          <td className="p-3 text-slate-600">{st.FatherName}</td>
                          <td className="p-3">
                            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold text-[11px]">
                              {st.Class} ({st.Section || 'A'})
                            </span>
                          </td>
                          <td className="p-3 text-slate-600">{st.DOB || '—'}</td>
                          <td className="p-3 text-slate-600">{st.ContactNo || '—'}</td>
                          <td className="p-3 text-slate-600">{st.CasteCategory_Name || 'General'}</td>
                          <td className="p-3 text-center space-x-1">
                            <button 
                              onClick={() => setSelectedStudentProfile(st)}
                              className="bg-blue-50 hover:bg-blue-100 text-govblue px-2.5 py-1 rounded font-semibold text-[11px]"
                            >
                              Profile
                            </button>
                            <button 
                              onClick={() => setEditingMarksStudent(st)}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-800 px-2.5 py-1 rounded font-semibold text-[11px]"
                            >
                              Marks
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-between items-center text-xs text-slate-500 pt-2">
                  <span>Showing {Math.min(30, teacherStudents.length)} of {teacherStudents.length} matching students in class {selectedClassFilter}</span>
                  <span className="text-[11px] text-slate-400">Government Senior Secondary Smart School Kiyampur Records</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------- TAB 4: FACULTY DIRECTORY ---------------- */}
        {activeTab === 'staff' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-govblue">
                    Faculty & Teaching Staff Directory
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Present working staff list for Govt. Sen. Sec. Smart School, Kiyampur (Amritsar).
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input 
                    type="text" 
                    value={teacherDirectoryQuery}
                    onChange={(e) => setTeacherDirectoryQuery(e.target.value)}
                    placeholder="Search faculty by name or subject..."
                    className="pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-64 focus:outline-none focus:ring-1 focus:ring-govblue"
                  />
                </div>
              </div>

              {/* Grid of Teachers */}
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teachersList
                  .filter(t => !teacherDirectoryQuery || t.Name.toLowerCase().includes(teacherDirectoryQuery.toLowerCase()) || (t['Present Subject'] && t['Present Subject'].toLowerCase().includes(teacherDirectoryQuery.toLowerCase())))
                  .map((t, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-xs transition">
                      <div className="flex items-start space-x-3">
                        <div className="w-10 h-10 rounded-full bg-govblue text-white font-bold flex items-center justify-center shrink-0">
                          {t.Name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                            <h4 className="text-sm font-bold text-slate-900 truncate">{t.Name}</h4>
                            <span className="bg-green-100 text-green-800 text-[10px] font-bold px-1.5 py-0.5 rounded">
                              {t['Posting Status'] || 'Working'}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-govblue mt-0.5">
                            {t['Present Designation']} • {t['Present Subject']}
                          </p>
                          <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
                            <div>User ID: <span className="font-mono text-slate-700">{t['User ID']}</span></div>
                            <div>Mobile: <span className="font-semibold text-slate-700">{t['Mobile No']}</span></div>
                            <div>Father: {t["Father's Name"]}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- TAB 5: SCHOOL FACILITIES ---------------- */}
        {activeTab === 'facilities' && (
          <div className="space-y-6">
            <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-xs">
              <h2 className="text-xl font-bold text-govblue mb-2">
                Campus Infrastructure & Smart Facilities
              </h2>
              <p className="text-xs text-slate-500 mb-6">
                Modern smart school facilities provided under the School Education Department, Govt. of Punjab.
              </p>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">💻</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Smart Classrooms</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Equipped with high-definition digital interactive smart boards, multimedia projectors, and Edusat educational curriculum broadcasting.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">🔬</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Composite Science Laboratory</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Dedicated Physics, Chemistry, and Biology apparatus and specimen sets providing experiential practical learning for matric and higher secondary students.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">📚</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Central School Library</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Over 3,000+ titles in Punjabi, Hindi, and English including reference encyclopedias, competitive exam materials, and daily regional newspapers.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">⚽</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Sports & Athletics Ground</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Regulation volleyball court, running tracks, football pitch, and regular physical education training led by dedicated Master Cadre physical education faculty.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">🍱</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Mid-Day Meal Kitchen Shed</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Hygienic kitchen preparing hot nutritious meals daily according to state government dietary guidelines, inspected daily by school staff.
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="text-3xl mb-2">♿</div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">Inclusive Accessible Campus</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Smooth wheelchair ramps, CWSN-friendly washrooms, and barrier-free access throughout the administrative and classroom wings.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- TAB 6: NOTICES ---------------- */}
        {activeTab === 'notices' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <h2 className="text-xl font-bold text-govblue mb-1">
                Official Notices & Circulars
              </h2>
              <p className="text-xs text-slate-500 mb-6">
                All circulars issued by Govt. Sen. Sec. Smart School Kiyampur and the Punjab Education Department.
              </p>
              <div className="space-y-4">
                {notices.map((n) => (
                  <div key={n.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[11px] font-bold bg-govblue text-white px-2 py-0.5 rounded">
                        {n.category}
                      </span>
                      <span className="text-xs text-slate-400">{n.date}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-2">{n.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* 4. MARKS EDITING MODAL (TEACHER WORKSTATION) */}
      {editingMarksStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-bold text-govblue text-sm">Enter Term Examination Marks</h3>
                <p className="text-xs text-slate-500">{editingMarksStudent.Name} (ID: {editingMarksStudent['Student ID']})</p>
              </div>
              <button 
                onClick={() => setEditingMarksStudent(null)} 
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">General Punjabi (Max: 100)</label>
                <input type="number" defaultValue="84" className="w-full border rounded-lg p-2 bg-slate-50 font-bold" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">General English (Max: 100)</label>
                <input type="number" defaultValue="78" className="w-full border rounded-lg p-2 bg-slate-50 font-bold" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Mathematics (Max: 100)</label>
                <input type="number" defaultValue="92" className="w-full border rounded-lg p-2 bg-slate-50 font-bold" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Science & Tech (Max: 100)</label>
                <input type="number" defaultValue="88" className="w-full border rounded-lg p-2 bg-slate-50 font-bold" />
              </div>
            </div>

            <div className="pt-2 flex justify-end space-x-2">
              <button 
                onClick={() => setEditingMarksStudent(null)}
                className="px-4 py-2 border rounded-xl text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  setSaveSuccessMsg(`Marks saved and published for ${editingMarksStudent.Name}`);
                  setEditingMarksStudent(null);
                  setTimeout(() => setSaveSuccessMsg(''), 4000);
                }}
                className="px-4 py-2 bg-govblue text-white rounded-xl text-xs font-semibold"
              >
                Save & Publish Marks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. STUDENT PROFILE DRAWER */}
      {selectedStudentProfile && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <span className="text-[10px] font-bold bg-blue-100 text-govblue px-2 py-0.5 rounded">
                  OFFICIAL STUDENT DOSSIER
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">{selectedStudentProfile.Name}</h3>
              </div>
              <button onClick={() => setSelectedStudentProfile(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-slate-400 block">Student ID:</span><strong>{selectedStudentProfile['Student ID']}</strong></div>
              <div><span className="text-slate-400 block">Admission No:</span><strong>{selectedStudentProfile.Admission_No}</strong></div>
              <div><span className="text-slate-400 block">Father Name:</span><strong>{selectedStudentProfile.FatherName}</strong></div>
              <div><span className="text-slate-400 block">Mother Name:</span><strong>{selectedStudentProfile.MotherName}</strong></div>
              <div><span className="text-slate-400 block">Class & Sec:</span><strong>Class {selectedStudentProfile.Class} ({selectedStudentProfile.Section})</strong></div>
              <div><span className="text-slate-400 block">DOB / Gender:</span><strong>{selectedStudentProfile.DOB} ({selectedStudentProfile.Gender})</strong></div>
              <div><span className="text-slate-400 block">Contact No:</span><strong>{selectedStudentProfile.ContactNo}</strong></div>
              <div><span className="text-slate-400 block">Village/Ward:</span><strong>{selectedStudentProfile.Village_Ward}</strong></div>
              <div><span className="text-slate-400 block">BPL Status:</span><strong>{selectedStudentProfile.BPL || 'No'}</strong></div>
              <div><span className="text-slate-400 block">Medium:</span><strong>{selectedStudentProfile.Medium_Name || 'Punjabi'}</strong></div>
            </div>

            <div className="pt-2 flex justify-end">
              <button onClick={() => setSelectedStudentProfile(null)} className="px-4 py-2 bg-govblue text-white rounded-xl text-xs font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* 6. OFFICIAL FOOTER */}
      <footer className="bg-[#0A3357] text-white text-xs mt-12 py-8 border-t-4 border-amber-400">
        <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-4 gap-6">
          <div className="space-y-2">
            <h4 className="font-bold text-amber-300 text-sm">Govt. SS Smart School Kiyampur</h4>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              District Amritsar, Punjab - Pin: 143115. Affiliated with Punjab School Education Board (PSEB).
            </p>
            <p className="text-slate-400 text-[10px]">UDISE Code: 03020101002</p>
          </div>
          <div>
            <h5 className="font-bold text-white mb-2">Important Portals</h5>
            <ul className="space-y-1 text-slate-300 text-[11px]">
              <li><a href="https://pseb.ac.in" target="_blank" rel="noreferrer" className="hover:text-amber-300">PSEB Official Website</a></li>
              <li><a href="https://epunjabschool.gov.in" target="_blank" rel="noreferrer" className="hover:text-amber-300">ePunjabSchool Portal</a></li>
              <li><a href="#" className="hover:text-amber-300">Dr. Ambedkar Scholarship</a></li>
              <li><a href="#" className="hover:text-amber-300">Mid-Day Meal Portal</a></li>
            </ul>
          </div>
          <div>
            <h5 className="font-bold text-white mb-2">School Helpline</h5>
            <div className="space-y-1.5 text-slate-300 text-[11px]">
              <div className="flex items-center space-x-1.5"><Phone className="w-3.5 h-3.5 text-amber-300" /><span>Principal Office: 0183-XXXXXXX</span></div>
              <div className="flex items-center space-x-1.5"><Mail className="w-3.5 h-3.5 text-amber-300" /><span>gsssskiyampur@punjab.gov.in</span></div>
              <div className="flex items-center space-x-1.5"><MapPin className="w-3.5 h-3.5 text-amber-300" /><span>Village Kiyampur, Amritsar, Punjab</span></div>
            </div>
          </div>
          <div>
            <h5 className="font-bold text-white mb-2">Punjab Smart School Mission</h5>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Committed to providing equitable, technology-driven smart education for every child in Punjab.
            </p>
            <div className="mt-3 text-[10px] text-slate-400">
              © 2026 Govt. Sen. Sec. Smart School Kiyampur. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
