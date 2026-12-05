import React, { useState, useEffect } from 'react';
import { 
  School, Search, Award, BookOpen, Users, Bell, Download, 
  Printer, CheckCircle2, AlertCircle, Shield, Lock, Unlock, 
  Phone, Mail, MapPin, ChevronRight, Filter, Edit3, Save, 
  FileSpreadsheet, ArrowLeft, ExternalLink, Calendar, Check,
  Sparkles, Clock, FileText, ChevronDown, GraduationCap, Building,
  LogOut, Eye, ArrowRight, X, Monitor, Microscope, Trophy, Landmark
} from 'lucide-react';
import { SCHOOL_LOGO } from './logo_base64';

const CLASS_LABELS = {
  All: 'All classes',
  '6th': 'Class 6',
  '7th': 'Class 7',
  '8th': 'Class 8',
  '9th': 'Class 9',
  '10th': 'Class 10',
  '12th': 'Class 12'
};

const ATTENDANCE_STATUSES = [
  { value: 'Present', label: 'Present', shortLabel: 'P' },
  { value: 'Absent', label: 'Absent', shortLabel: 'A' },
  { value: 'Leave', label: 'Leave', shortLabel: 'L' }
];

const STAFF_LABELS = {
  'Master Cadre': 'Master Cadre',
  Lecturer: 'Lecturer',
  'School Librarian': 'School Librarian',
  SLA: 'SLA',
  'Vocational Lecturer': 'Vocational Lecturer',
  'Computer Faculty': 'Computer Faculty',
  'Vocational Trainer (NSQF)': 'Vocational Trainer',
  Clerk: 'Clerk',
  ENGLISH: 'English',
  'PHYSICAL EDUCATION': 'Physical Education',
  'POLITICAL SCIENCE': 'Political Science',
  SCIENCE: 'Science',
  HORTICULTURE: 'Horticulture',
  'COMPUTER SCIENCE': 'Computer Science',
  'TRAVEL AND TOURISM TECHNIQUES': 'Travel and Tourism',
  'MECHANICAL SERVICING (GENERAL)': 'Mechanical Servicing',
  MATHEMATICS: 'Mathematics',
  Healthcare: 'Healthcare',
  DPE: 'Physical Education',
  Working: 'Working'
};

export default function App() {
  const [activeTab, setActiveTab] = useState('login');
  const [currentUser, setCurrentUser] = useState(null);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [studentAttendance, setStudentAttendance] = useState(null);
  const [studentAttendanceError, setStudentAttendanceError] = useState('');
  const [isStudentAttendanceLoading, setIsStudentAttendanceLoading] = useState(false);
  const [stats, setStats] = useState({ 
    totalStudents: 297, 
    totalTeachers: 20, 
    udiseCode: '03020101002',
    schoolName: 'Govt. Sen. Sec. Smart School, Kiyampur',
    classBreakdown: { '6th': 34, '7th': 32, '8th': 48, '9th': 51, '10th': 63, '12th': 69 }
  });
  const [notices, setNotices] = useState([]);

  // ---------------- STUDENT RESULT & LOGIN STATE ----------------
  const [searchStudentId, setSearchStudentId] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [studentResult, setStudentResult] = useState(null);
  const [resultError, setResultError] = useState('');
  const [isSearchingResult, setIsSearchingResult] = useState(false);

  // ---------------- TEACHER WORKSTATION STATE ----------------
  const [isTeacherAuthenticated, setIsTeacherAuthenticated] = useState(false);
  const [teacherLoginId, setTeacherLoginId] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherAuthError, setTeacherAuthError] = useState('');
  const [isTeacherLoading, setIsTeacherLoading] = useState(false);
  const [loggedInTeacherInfo, setLoggedInTeacherInfo] = useState(null);
  const [teacherToken, setTeacherToken] = useState('');
  const [showTeacherPassword, setShowTeacherPassword] = useState(false);

  const [teacherStudents, setTeacherStudents] = useState([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState('All');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const [selectedStudentProfile, setSelectedStudentProfile] = useState(null);
  const [attendanceDate, setAttendanceDate] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [attendanceMessage, setAttendanceMessage] = useState('');

  // ---------------- FACULTY DIRECTORY SEARCH STATE ----------------
  const [teachersList, setTeachersList] = useState([]);
  const [facultySearchQuery, setFacultySearchQuery] = useState('');
  const [hasSearchedFaculty, setHasSearchedFaculty] = useState(false);

  const portalNavigation = currentUser?.role === 'teacher'
    ? [
      { id: 'teacher', label: 'Dashboard' },
      { id: 'staff', label: 'Faculty' },
      { id: 'notices', label: 'Notices' },
      { id: 'facilities', label: 'School facilities' },
      { id: 'contact', label: 'Contact' }
    ]
    : currentUser?.role === 'student'
      ? [
        { id: 'student-dashboard', label: 'My portal' },
        { id: 'notices', label: 'Notices' },
        { id: 'facilities', label: 'School facilities' },
        { id: 'contact', label: 'Contact' }
      ]
      : [];

  // Fetch initial data
  useEffect(() => {
    fetchStats();
    fetchNotices();
    fetchPublicTeachers();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      // Keep defaults
    }
  };

  const fetchNotices = async () => {
    try {
      const res = await fetch('/api/notices');
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
      }
    } catch {
      // Keep defaults
    }
  };

  const fetchPublicTeachers = async () => {
    try {
      const res = await fetch('/api/teachers/public');
      if (res.ok) {
        const data = await res.json();
        setTeachersList(data.teachers || []);
      }
    } catch {
      // Keep defaults
    }
  };

  // Fetch Teacher Workstation Students
  const fetchTeacherStudents = async (cls = selectedClassFilter, q = teacherSearchQuery) => {
    try {
      let url = `/api/students?className=${cls}&limit=500`;
      if (q) url += `&query=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: teacherToken ? { Authorization: `Bearer ${teacherToken}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setTeacherStudents(data.students || []);
      }
    } catch {
      // Keep defaults
    }
  };

  useEffect(() => {
    if (isTeacherAuthenticated) {
      fetchTeacherStudents(selectedClassFilter, teacherSearchQuery);
    }
  }, [isTeacherAuthenticated, teacherToken, selectedClassFilter, teacherSearchQuery]);

  useEffect(() => {
    if (currentUser?.role !== 'student') return;

    const fetchStudentAttendance = async () => {
      setIsStudentAttendanceLoading(true);
      setStudentAttendanceError('');
      try {
        const params = new URLSearchParams({ date: attendanceDate });
        const res = await fetch(`/api/student/attendance?${params}`, {
          headers: { Authorization: `Bearer ${currentUser.token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Attendance could not be loaded.');
        setStudentAttendance(data.status);
      } catch (error) {
        setStudentAttendanceError(error.message || 'Attendance could not be loaded.');
      } finally {
        setIsStudentAttendanceLoading(false);
      }
    };

    fetchStudentAttendance();
  }, [currentUser, attendanceDate]);

  const handlePortalLogin = async (event) => {
    event.preventDefault();
    setLoginError('');
    setIsLoginLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginIdentifier.trim(), password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError('The ID or password is incorrect. Check your school-issued credentials and try again.');
        return;
      }

      setCurrentUser({ role: data.role, token: data.token, profile: data.profile });
      setLoginPassword('');
      setStudentResult(data.role === 'student' ? { student: data.profile } : null);
      setSelectedClassFilter('All');

      if (data.role === 'teacher') {
        setIsTeacherAuthenticated(true);
        setTeacherToken(data.token);
        setLoggedInTeacherInfo(data.profile);
        setActiveTab('teacher');
      } else {
        setIsTeacherAuthenticated(false);
        setTeacherToken('');
        setLoggedInTeacherInfo(null);
        setActiveTab('student-dashboard');
      }
    } catch {
      setLoginError('The portal could not connect to the school server. Please try again.');
    } finally {
      setIsLoginLoading(false);
    }
  };

  // Handle Student Result & Login
  const handleSearchResult = async (e) => {
    if (e) e.preventDefault();
    const sid = searchStudentId.trim();
    const pwd = studentPassword.trim();

    if (!sid) {
      setResultError('Enter your student ID.');
      return;
    }

    setIsSearchingResult(true);
    setResultError('');
    setStudentResult(null);

    try {
      // Student records are returned only after credentials are verified.
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          studentId: sid, 
          password: pwd
        })
      });

      const data = await res.json();
      if (data.success) {
        setStudentResult(data);
      } else {
        setResultError(data.message || 'No student record was found. Check your ID and password.');
      }
    } catch {
      setResultError('Could not connect to the server. Please try again.');
    } finally {
      setIsSearchingResult(false);
    }
  };

  // Handle Teacher Workstation Login
  const handleTeacherLogin = async (e) => {
    if (e) e.preventDefault();
    setTeacherAuthError('');
    const tid = teacherLoginId.trim();
    const pwd = teacherPassword.trim();

    if (!tid || !pwd) {
      setTeacherAuthError('Enter your teacher ID or mobile number and password.');
      return;
    }

    setIsTeacherLoading(true);
    try {
      const res = await fetch('/api/auth/teacher-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: tid, password: pwd })
      });
      const data = await res.json();
      if (data.success) {
        setIsTeacherAuthenticated(true);
        setTeacherToken(data.token || '');
        setLoggedInTeacherInfo(data.teacher);
        setTeacherAuthError('');
      } else {
        setTeacherAuthError(data.message || 'The teacher ID or password is incorrect.');
      }
    } catch {
      setTeacherAuthError('Could not connect to the server.');
    } finally {
      setIsTeacherLoading(false);
    }
  };

  // Logout Teacher Workstation
  const handleTeacherLogout = () => {
    setCurrentUser(null);
    setActiveTab('login');
    setIsTeacherAuthenticated(false);
    setTeacherToken('');
    setLoggedInTeacherInfo(null);
    setTeacherLoginId('');
    setTeacherPassword('');
    setLoginIdentifier('');
    setLoginPassword('');
    setLoginError('');
    setStudentResult(null);
    setStudentAttendance(null);
    setSelectedStudentProfile(null);
    setAttendanceRecords({});
  };

  const fetchAttendance = async (date = attendanceDate, className = selectedClassFilter) => {
    if (!teacherToken || !date) return;
    setAttendanceLoading(true);
    setAttendanceError('');
    setAttendanceMessage('');
    try {
      const params = new URLSearchParams({ date, className });
      const res = await fetch(`/api/attendance?${params}`, {
        headers: { Authorization: `Bearer ${teacherToken}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Attendance records could not be loaded.');
      setAttendanceRecords(data.records || {});
    } catch (error) {
      setAttendanceRecords({});
      setAttendanceError(error.message || 'Attendance records could not be loaded.');
    } finally {
      setAttendanceLoading(false);
    }
  };

  useEffect(() => {
    if (isTeacherAuthenticated) fetchAttendance();
  }, [isTeacherAuthenticated, teacherToken, attendanceDate, selectedClassFilter]);

  const saveAttendance = async () => {
    if (selectedClassFilter === 'All') {
      setAttendanceError('Select a class before saving attendance.');
      return;
    }

    setAttendanceSaving(true);
    setAttendanceError('');
    setAttendanceMessage('');
    try {
      const records = Object.entries(attendanceRecords).map(([studentId, status]) => ({ studentId, status }));
      const res = await fetch('/api/attendance', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teacherToken}`
        },
        body: JSON.stringify({ date: attendanceDate, className: selectedClassFilter, records })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Attendance could not be saved.');
      setAttendanceRecords(data.records || {});
      setAttendanceMessage(`Attendance saved for ${data.markedCount} students.`);
    } catch (error) {
      setAttendanceError(error.message || 'Attendance could not be saved.');
    } finally {
      setAttendanceSaving(false);
    }
  };

  // Filtered Faculty for Search tab (Privacy Protected)
  const filteredFaculty = teachersList.filter(t => {
    if (!facultySearchQuery.trim()) return false; // Don't show all openly until searched
    const q = facultySearchQuery.toLowerCase().trim();
    return (
      (t.name && t.name.toLowerCase().includes(q)) ||
      (t.subject && t.subject.toLowerCase().includes(q)) ||
      (t.designation && t.designation.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col selection:bg-[#0F4C81] selection:text-white">
      
      {/* ---------------- 1. PUNJAB GOVT TOP STRIPE ---------------- */}
      <div className="bg-[#0A2540] text-white text-xs py-1.5 px-4 shadow-inner border-b border-blue-900/40">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          
          <div className="flex items-center space-x-2 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933] inline-block shadow-xs"></span>
            <span className="text-amber-300 font-bold tracking-wide">Punjab Government</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-200">Department of School Education, Punjab</span>
          </div>

          <div className="flex items-center space-x-4 text-slate-300 text-[11px]">
            <span>UDISE Code: <strong className="text-amber-300 font-mono">03020101002</strong></span>
            <span className="hidden sm:inline">Ajnala Block • Amritsar, Punjab - 143102</span>
            <a 
              href="https://epunjabschool.gov.in" 
              target="_blank" 
              rel="noreferrer" 
              className="text-blue-300 hover:text-white flex items-center space-x-1"
            >
              <span>ePunjabSchool</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a 
              href="https://pseb.ac.in" 
              target="_blank" 
              rel="noreferrer" 
              className="text-blue-300 hover:text-white flex items-center space-x-1"
            >
              <span>PSEB Mohali</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

        </div>
      </div>

      {/* ---------------- 2. OFFICIAL SCHOOL HEADER & DESKTOP NAVBAR ---------------- */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          
          {/* Logo & School Name */}
          <div 
            onClick={() => setActiveTab(currentUser?.role === 'teacher' ? 'teacher' : currentUser?.role === 'student' ? 'student-dashboard' : 'login')}
            className="flex items-center space-x-3.5 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full border-2 border-[#0F4C81] overflow-hidden shadow-xs shrink-0 bg-white p-0.5">
              <img 
                src={SCHOOL_LOGO} 
                alt="Govt. School Kiyampur crest"
                className="w-full h-full object-cover rounded-full group-hover:scale-105 transition" 
              />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#E65100] uppercase tracking-wider flex items-center space-x-1.5">
                <span>Government Senior Secondary Smart School Kiyampur</span>
                <span className="bg-amber-100 text-amber-800 text-[9px] px-1.5 py-0.2 rounded font-semibold">Established 1954</span>
              </div>
              <h1 className="text-base sm:text-lg md:text-xl font-black text-[#0F4C81] tracking-tight leading-tight">
                Govt. Senior Secondary Smart School Kiyampur
              </h1>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                District Amritsar, Punjab • Punjab School Education Board • Classes 6 to 12
              </p>
            </div>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden xl:flex items-center space-x-1 font-semibold text-xs text-slate-700">
            {currentUser && portalNavigation.map(item => (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className={`px-3 py-2 rounded-lg transition ${activeTab === item.id ? 'bg-blue-50 text-[#0F4C81] font-bold border-b-2 border-[#0F4C81]' : 'hover:text-[#0F4C81] hover:bg-slate-50'}`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Header Action Button */}
          {currentUser && (
            <button
              onClick={handleTeacherLogout}
              className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs flex items-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          )}

        </div>

        {/* Mobile Horizontal Scrollable Nav */}
        {currentUser && <div className="xl:hidden flex overflow-x-auto py-2 px-3 space-x-2 bg-slate-50 border-t border-slate-200 text-xs font-semibold">
          {portalNavigation.map(m => (
            <button
              key={m.id}
              onClick={() => setActiveTab(m.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${activeTab === m.id ? 'bg-[#0F4C81] text-white' : 'text-slate-700 bg-white border border-slate-200'}`}
            >
              {m.label}
            </button>
          ))}
        </div>}
      </header>

      {/* ---------------- 3. MAIN WEBPAGE BODY ---------------- */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">

        {activeTab === 'login' && (
          <div className="max-w-5xl mx-auto grid lg:grid-cols-2 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
            <section className="bg-gradient-to-br from-[#0A2540] via-[#0F4C81] to-[#1E6FB8] p-8 md:p-12 text-white flex flex-col justify-between gap-10">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-amber-200">
                  <Shield className="h-4 w-4" />
                  School Management Portal
                </span>
                <h2 className="mt-6 text-3xl font-black leading-tight sm:text-4xl">
                  One secure sign-in for students and teachers
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-blue-100">
                  Use your school-issued ID and password. The portal identifies your account and opens the correct student or teacher workspace.
                </p>
              </div>
              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4">
                <img src={SCHOOL_LOGO} alt="School crest" className="h-14 w-14 rounded-full border-2 border-white/70 bg-white object-cover" />
                <div>
                  <p className="font-bold">GSSSS Kiyampur</p>
                  <p className="text-xs text-blue-100">Amritsar, Punjab • Classes 6–12</p>
                </div>
              </div>
            </section>

            <section className="p-6 sm:p-10 md:p-12">
              <div className="mx-auto max-w-md">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Welcome</span>
                <h2 className="mt-1 text-2xl font-black text-[#0F4C81]">Sign in to your portal</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Students and staff use the same sign-in form.
                </p>

                <form onSubmit={handlePortalLogin} className="mt-7 space-y-5">
                  <div>
                    <label htmlFor="portal-identifier" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Student ID, Teacher ID or registered mobile
                    </label>
                    <input
                      id="portal-identifier"
                      autoComplete="username"
                      required
                      value={loginIdentifier}
                      onChange={(event) => setLoginIdentifier(event.target.value)}
                      placeholder="Enter your school ID or mobile number"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                  </div>

                  <div>
                    <label htmlFor="portal-password" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Password
                    </label>
                    <input
                      id="portal-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(event) => setLoginPassword(event.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                  </div>

                  {loginError && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {loginError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoginLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 py-3 font-bold text-white shadow-sm transition hover:bg-[#0A3357] disabled:opacity-60"
                  >
                    {isLoginLoading ? 'Checking credentials…' : 'Continue to portal'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
                  <strong>Teacher verification:</strong> This local preview uses the existing school ID and password. Phone OTP is not enabled; it can be added after an SMS verification service is connected.
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'student-dashboard' && currentUser?.role === 'student' && (
          <div className="space-y-6">
            <section className="rounded-3xl bg-gradient-to-r from-[#0F4C81] to-[#1E6FB8] p-6 text-white shadow-md sm:p-8">
              <p className="text-sm font-bold text-blue-100">Student portal</p>
              <h2 className="mt-1 text-2xl font-black sm:text-3xl">Welcome, {currentUser.profile.Name}</h2>
              <p className="mt-2 text-sm text-blue-100">
                Class {CLASS_LABELS[currentUser.profile.Class] || currentUser.profile.Class}
                {currentUser.profile.Section ? ` • Section ${currentUser.profile.Section}` : ''}
                {' • '}Student ID: {currentUser.profile['Student ID']}
              </p>
            </section>

            <div className="grid gap-4 md:grid-cols-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Today’s attendance</p>
                <p className="mt-2 text-xl font-black text-[#0F4C81]">
                  {isStudentAttendanceLoading
                    ? 'Loading…'
                    : studentAttendance
                      ? (ATTENDANCE_STATUSES.find((status) => status.value === studentAttendance)?.label || studentAttendance)
                      : 'Not marked'}
                </p>
                {studentAttendanceError && <p role="alert" className="mt-2 text-xs text-red-600">{studentAttendanceError}</p>}
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Examination results</p>
                <p className="mt-2 text-sm font-semibold text-slate-700">No official marks have been published here yet.</p>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Homework & timetable</p>
                <p className="mt-2 text-sm font-semibold text-slate-700">Ask your class teacher for the latest schedule.</p>
              </section>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">My profile</h3>
              <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Father’s name', currentUser.profile.FatherName],
                  ['Mother’s name', currentUser.profile.MotherName],
                  ['Date of birth', currentUser.profile.DOB],
                  ['Admission number', currentUser.profile.Admission_No],
                  ['Stream', currentUser.profile.Stream],
                  ['Medium', currentUser.profile.Medium_Name]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-3">
                    <span className="block text-xs text-slate-500">{label}</span>
                    <strong className="mt-1 block text-slate-800">{value || '—'}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-slate-900">School notices</h3>
                <button onClick={() => setActiveTab('notices')} className="text-sm font-bold text-[#0F4C81] hover:underline">
                  View all
                </button>
              </div>
              <div className="space-y-3">
                {notices.slice(0, 2).map((notice) => (
                  <article key={notice.id} className="rounded-xl bg-slate-50 p-4">
                    <span className="text-xs font-bold text-amber-700">{notice.badge}</span>
                    <h4 className="mt-1 font-bold text-slate-800">{notice.title}</h4>
                    <p className="mt-1 text-sm text-slate-600">{notice.content}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 1: HOME OVERVIEW                                     */}
        {/* ========================================================= */}
        {activeTab === 'home' && (
          <div className="space-y-8">
            
            {/* Hero Workstation Banner */}
            <div className="bg-gradient-to-r from-[#0F4C81] via-[#155A9C] to-[#1E6FB8] text-white rounded-3xl p-6 md:p-10 shadow-lg relative overflow-hidden">
              <div className="max-w-3xl space-y-4 relative z-10">
                <span className="inline-block bg-white/15 border border-white/20 text-amber-300 text-xs font-bold px-3.5 py-1 rounded-full">
                  ★ ਪੰਜਾਬ ਸਰਕਾਰ ਦੇ ਸਮਾਰਟ ਸਕੂਲ ਦਾ ਪੋਰਟਲ • ਅਕਾਦਮਿਕ ਸੈਸ਼ਨ 2026-27
                </span>
                <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
                  ਸਮਾਰਟ ਸਿੱਖਿਆ ਨਾਲ ਪਿੰਡਾਂ ਦੇ ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਬਿਹਤਰ ਭਵਿੱਖ
                </h2>
                <p className="text-blue-100 text-sm md:text-base leading-relaxed font-normal">
                  ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ, ਅੰਮ੍ਰਿਤਸਰ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਸਕੂਲ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਵੇਖੋ, ਵਿਦਿਆਰਥੀ ਆਪਣਾ ਰਿਕਾਰਡ ਜਾਣਨ ਅਤੇ ਅਧਿਆਪਕ ਸੁਰੱਖਿਅਤ ਡੈਸ਼ਬੋਰਡ ਰਾਹੀਂ ਕਲਾਸ ਦਾ ਕੰਮ ਸੰਭਾਲਣ।
                </p>
                <div className="pt-2 flex flex-wrap gap-3.5">
                  <button 
                    onClick={() => setActiveTab('result')}
                    className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-black px-6 py-3 rounded-xl shadow-md text-sm flex items-center space-x-2 transition"
                  >
                    <Award className="w-4 h-4" />
                    <span>ਵਿਦਿਆਰਥੀ ਨਤੀਜਾ ਵੇਖੋ</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('teacher')}
                    className="bg-white/15 hover:bg-white/25 text-white font-bold px-5 py-3 rounded-xl border border-white/30 text-sm flex items-center space-x-2 transition backdrop-blur-xs"
                  >
                    <Lock className="w-4 h-4 text-amber-300" />
                    <span>ਅਧਿਆਪਕ ਡੈਸ਼ਬੋਰਡ</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick 4 Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { emoji: '🎓', value: stats.totalStudents || 297, label: 'ਦਰਜ ਵਿਦਿਆਰਥੀ', color: 'text-[#0F4C81]' },
                { emoji: '👨‍🏫', value: `${stats.totalTeachers || 20}`, label: 'ਅਧਿਆਪਕ ਅਤੇ ਸਟਾਫ਼', color: 'text-emerald-700' },
                { emoji: '📚', value: '6ਵੀਂ–12ਵੀਂ', label: 'ਜਮਾਤਾਂ • ਪੰਜਾਬ ਸਕੂਲ ਸਿੱਖਿਆ ਬੋਰਡ', color: 'text-amber-700' },
                { emoji: '🏆', value: 'ਸਮਾਰਟ', label: 'ਡਿਜ਼ੀਟਲ ਸਿੱਖਿਆ ਦੀ ਸਹੂਲਤ', color: 'text-purple-700' },
              ].map((s, idx) => (
                <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                  <div className="text-2xl mb-1">{s.emoji}</div>
                  <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
                  <div className="text-xs font-semibold text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Main Action Cards: Student Portal vs Teacher Workstation */}
            <div className="grid md:grid-cols-2 gap-6">
              
              {/* Card 1: Student Result Portal */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-12 h-12 bg-blue-50 text-[#0F4C81] rounded-2xl flex items-center justify-center mb-3">
                    <Award className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    ਵਿਦਿਆਰਥੀ ਰਿਕਾਰਡ ਅਤੇ ਨਤੀਜਾ ਪੋਰਟਲ
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    ਵਿਦਿਆਰਥੀ ਆਪਣੀ ਪਛਾਣ ਨਾਲ ਲੌਗਇਨ ਕਰਕੇ ਨਿੱਜੀ ਰਿਕਾਰਡ ਵੇਖ ਸਕਦੇ ਹਨ। ਅਧਿਕਾਰਕ ਅੰਕ ਸਕੂਲ ਦੇ ਰਿਕਾਰਡ ਵਿੱਚ ਜੋੜੇ ਜਾਣ ਤੋਂ ਬਾਅਦ ਹੀ ਨਤੀਜਾ ਇੱਥੇ ਦਿਖੇਗਾ।
                  </p>
                </div>
                <button 
                  onClick={() => setActiveTab('result')}
                  className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-2 transition shadow-xs"
                >
                  <span>ਵਿਦਿਆਰਥੀ ਪੋਰਟਲ ਖੋਲ੍ਹੋ</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Card 2: Teacher & Admin Workstation */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mb-3">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    ਅਧਿਆਪਕ ਅਤੇ ਪ੍ਰਬੰਧਕ ਡੈਸ਼ਬੋਰਡ
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    ਅਧਿਆਪਕ ਸੁਰੱਖਿਅਤ ਲੌਗਇਨ ਕਰਕੇ ਵਿਦਿਆਰਥੀਆਂ ਦੀ ਸੂਚੀ ਵੇਖਣ, ਜਮਾਤ ਅਨੁਸਾਰ ਛਾਂਟਣ, ਵਿਦਿਆਰਥੀ ਪ੍ਰੋਫ਼ਾਈਲ ਖੋਲ੍ਹਣ ਅਤੇ ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ ਲਗਾਉਣ।
                  </p>
                </div>
                <button 
                  onClick={() => setActiveTab('teacher')}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-2 transition shadow-xs"
                >
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>ਅਧਿਆਪਕ ਡੈਸ਼ਬੋਰਡ ਖੋਲ੍ਹੋ</span>
                </button>
              </div>

            </div>

            {/* School Notices & Principal's Note */}
            <div className="grid md:grid-cols-3 gap-6">
              
              <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <Bell className="w-5 h-5 text-[#0F4C81]" />
                    <span>ਸਕੂਲ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਅਤੇ ਸਰਕੂਲਰ</span>
                  </h3>
                  <button onClick={() => setActiveTab('notices')} className="text-xs text-[#0F4C81] font-bold hover:underline">
                    ਸਾਰੀਆਂ ਵੇਖੋ
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {notices.slice(0, 3).map((n) => (
                    <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-bold bg-blue-100 text-[#0F4C81] px-2 py-0.5 rounded">
                          {n.badge}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">{n.date}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-800">{n.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Principal's Note */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center space-x-2">
                    <span>👨‍💼 ਪ੍ਰਿੰਸੀਪਲ ਦਾ ਸੰਦੇਸ਼</span>
                  </h3>
                  <blockquote className="text-xs text-slate-600 italic leading-relaxed border-l-2 border-[#0F4C81] pl-3 py-1">
                    “ਕਿਆਮਪੁਰ ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਸਾਡਾ ਉਦੇਸ਼ ਹਰ ਵਿਦਿਆਰਥੀ ਨੂੰ ਗੁਣਵੱਤਾ ਵਾਲੀ ਸਿੱਖਿਆ, ਡਿਜ਼ੀਟਲ ਸਹੂਲਤਾਂ ਅਤੇ ਸਰਵਪੱਖੀ ਵਿਕਾਸ ਦੇ ਮੌਕੇ ਦੇਣਾ ਹੈ।”
                  </blockquote>
                </div>
                <div className="pt-3 border-t border-slate-100 text-xs">
                  <div className="font-bold text-[#0F4C81]">ਪ੍ਰਿੰਸੀਪਲ / ਸਕੂਲ ਮੁਖੀ</div>
                  <div className="text-slate-500">ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ, ਕਿਆਮਪੁਰ</div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 2: ABOUT SCHOOL                                      */}
        {/* ========================================================= */}
        {activeTab === 'about' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-10 shadow-xs space-y-8">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                ਸਾਡੇ ਸਕੂਲ ਬਾਰੇ
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-[#0F4C81] mt-1">
                ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ, ਕਿਆਮਪੁਰ
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                ਯੂ-ਡਾਈਸ ਕੋਡ: 03020101002 • ਬਲਾਕ: ਅਜਨਾਲਾ • ਜ਼ਿਲ੍ਹਾ: ਅੰਮ੍ਰਿਤਸਰ, ਪੰਜਾਬ - 143102
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <p>
                  <strong>1954</strong> ਵਿੱਚ ਸਥਾਪਿਤ ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ ਸੱਤ ਦਹਾਕਿਆਂ ਤੋਂ ਅੰਮ੍ਰਿਤਸਰ ਜ਼ਿਲ੍ਹੇ ਦੇ ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਸਿੱਖਿਆ ਦੇ ਰਿਹਾ ਹੈ। ਪੰਜਾਬ ਸਕੂਲ ਸਿੱਖਿਆ ਵਿਭਾਗ ਅਧੀਨ ਇਹ ਸਕੂਲ <strong>ਛੇਵੀਂ ਤੋਂ ਬਾਰ੍ਹਵੀਂ ਜਮਾਤ</strong> ਤੱਕ ਸਿੱਖਿਆ ਪ੍ਰਦਾਨ ਕਰਦਾ ਹੈ।
                </p>
                <p>
                  ਸਮਾਰਟ ਸਕੂਲ ਯੋਜਨਾ ਤਹਿਤ ਕਲਾਸਰੂਮਾਂ ਵਿੱਚ ਡਿਜ਼ੀਟਲ ਸਿੱਖਿਆ ਅਤੇ ਕੰਪਿਊਟਰ-ਆਧਾਰਿਤ ਸਿੱਖਣ ਦੀਆਂ ਸਹੂਲਤਾਂ ਨੂੰ ਉਤਸ਼ਾਹਿਤ ਕੀਤਾ ਜਾਂਦਾ ਹੈ।
                </p>
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-200 space-y-2">
                  <h4 className="font-bold text-xs text-[#0F4C81]">ਸਕੂਲ ਦੀਆਂ ਮੁੱਖ ਜਾਣਕਾਰੀਆਂ:</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                    <li>ਛੇਵੀਂ ਤੋਂ ਬਾਰ੍ਹਵੀਂ ਜਮਾਤ ਤੱਕ {stats.totalStudents || 297} ਵਿਦਿਆਰਥੀ</li>
                    <li>{stats.totalTeachers || 20} ਅਧਿਆਪਕ ਅਤੇ ਸਟਾਫ਼ ਮੈਂਬਰ</li>
                    <li>ਸਮਾਰਟ ਕਲਾਸਰੂਮ ਅਤੇ ਡਿਜ਼ੀਟਲ ਸਿੱਖਿਆ ਸਹੂਲਤਾਂ</li>
                    <li>ਪੰਜਾਬੀ ਸਾਹਿਤ ਅਤੇ ਪਾਠ ਪੁਸਤਕਾਂ ਲਈ ਸਕੂਲ ਲਾਇਬ੍ਰੇਰੀ</li>
                    <li>ਵਿਦਿਆਰਥੀਆਂ ਲਈ ਸਰਕਾਰੀ ਸਿੱਖਿਆ ਯੋਜਨਾਵਾਂ ਦੀ ਜਾਣਕਾਰੀ</li>
                  </ul>
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4 text-center">
                <div className="w-28 h-28 rounded-full bg-white mx-auto overflow-hidden shadow-md border-4 border-[#FFD54F]/50 p-1">
                  <img src={SCHOOL_LOGO} alt="ਸਕੂਲ ਦਾ ਚਿੰਨ੍ਹ" className="w-full h-full object-cover rounded-full" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">ਸ.ਸੀ.ਸੈ. ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ</h3>
                  <p className="text-xs text-amber-600 font-bold">ਯੂ-ਡਾਈਸ: 03020101002</p>
                  <p className="text-xs text-slate-500 mt-1">ਪੰਜਾਬ ਸਕੂਲ ਸਿੱਖਿਆ ਬੋਰਡ ਨਾਲ ਸੰਬੰਧਿਤ</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 3: STUDENT RESULT PORTAL (SEARCH & AUTH PROTECTED)   */}
        {/* ========================================================= */}
        {activeTab === 'result' && (
          <div className="max-w-4xl mx-auto space-y-6">
            
            {/* Search Box Card */}
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
              
              <div className="text-center max-w-lg mx-auto space-y-1">
                <div className="w-12 h-12 bg-blue-50 text-[#0F4C81] rounded-2xl flex items-center justify-center mx-auto mb-2">
                  <Award className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-[#0F4C81]">
                  ਵਿਦਿਆਰਥੀ ਲੌਗਇਨ ਅਤੇ ਨਤੀਜਾ
                </h2>
                <p className="text-xs text-slate-500">
                  ਆਪਣਾ ਵਿਦਿਆਰਥੀ ਰਿਕਾਰਡ ਵੇਖਣ ਲਈ ਸਕੂਲ ਵੱਲੋਂ ਦਿੱਤਾ ਪਛਾਣ ਨੰਬਰ ਅਤੇ ਪਾਸਵਰਡ ਦਰਜ ਕਰੋ।
                </p>
              </div>

              <form onSubmit={handleSearchResult} className="space-y-4 max-w-md mx-auto">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ਵਿਦਿਆਰਥੀ ਪਛਾਣ ਨੰਬਰ / ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਨੰਬਰ:
                  </label>
                  <input 
                    type="text" 
                    required
                    value={searchStudentId}
                    onChange={(e) => setSearchStudentId(e.target.value)}
                    placeholder="ਸਕੂਲ ਵੱਲੋਂ ਦਿੱਤਾ ਪਛਾਣ ਨੰਬਰ"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ਪਾਸਵਰਡ:
                  </label>
                  <div className="relative">
                    <input
                      type={showStudentPassword ? 'text' : 'password'}
                      required
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      placeholder="ਆਪਣਾ ਪਾਸਵਰਡ ਦਰਜ ਕਰੋ"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 pr-11 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F4C81]"
                      aria-label={showStudentPassword ? 'ਪਾਸਵਰਡ ਲੁਕਾਓ' : 'ਪਾਸਵਰਡ ਵਿਖਾਓ'}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {resultError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{resultError}</span>
                  </div>
                )}

                <button 
                  type="submit"
                  disabled={isSearchingResult}
                  className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-3 rounded-xl text-xs sm:text-sm transition flex items-center justify-center space-x-2 shadow-sm"
                >
                  {isSearchingResult ? (
                    <span>ਰਿਕਾਰਡ ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ...</span>
                  ) : (
                    <>
                      <span>ਲੌਗਇਨ ਕਰਕੇ ਪ੍ਰੋਫ਼ਾਈਲ ਵੇਖੋ</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

              </form>

            </div>

            {/* Show only sourced student information; examination marks are not in the school dataset. */}
            {studentResult && (
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                      Verified student profile
                    </span>
                    <h3 className="text-xl font-black text-[#0F4C81] mt-1">
                      {studentResult.student.Name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Class: {CLASS_LABELS[studentResult.student.Class] || studentResult.student.Class} ({studentResult.student.Section || 'A'}) • Roll No: {studentResult.student.Sno} • Student ID: {studentResult.student['Student ID']}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setStudentResult(null)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-xl transition"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Official examination marks are not available in the school records yet. Results will appear here after the school publishes them.
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  {[
                    ["Father's name", studentResult.student.FatherName],
                    ["Mother's name", studentResult.student.MotherName],
                    ['Date of birth', studentResult.student.DOB],
                    ['Admission number', studentResult.student.Admission_No],
                    ['Stream', studentResult.student.Stream],
                    ['Medium', studentResult.student.Medium_Name]
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span className="text-slate-400 block text-[10px]">{label}</span>
                      <strong className="text-slate-800">{value || '—'}</strong>
                    </div>
                  ))}
                </div>

              </div>
            )}

          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 4: TEACHER WORKSTATION (PASSWORD PROTECTED)           */}
        {/* ========================================================= */}
        {activeTab === 'teacher' && (
          <div>
            {!isTeacherAuthenticated ? (
              /* Teacher Passcode Login Screen */
              <div className="max-w-md mx-auto bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-md space-y-6">
                
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto mb-2">
                    <Lock className="w-6 h-6" />
                  </div>
                          <h3 className="text-xl font-black text-[#0F4C81]">
                    Teacher and staff sign-in
                  </h3>
                  <p className="text-xs text-slate-500">
                    Enter your teacher ID or registered mobile number and password.
                  </p>
                </div>

                <form onSubmit={handleTeacherLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Teacher ID or registered mobile:
                    </label>
                    <input 
                      type="text" 
                      required
                      placeholder="Enter your teacher ID or mobile number"
                      value={teacherLoginId}
                      onChange={(e) => setTeacherLoginId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81] font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Password:
                    </label>
                    <div className="relative">
                      <input
                        type={showTeacherPassword ? 'text' : 'password'}
                        required
                        placeholder="Enter your password"
                        value={teacherPassword}
                        onChange={(e) => setTeacherPassword(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 pr-11 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTeacherPassword((visible) => !visible)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F4C81]"
                        aria-label={showTeacherPassword ? 'Hide password' : 'Show password'}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {teacherAuthError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{teacherAuthError}</span>
                    </div>
                  )}

                  <button 
                    type="submit"
                    disabled={isTeacherLoading}
                    className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-3 rounded-xl text-xs sm:text-sm transition flex items-center justify-center space-x-2 shadow-sm"
                  >
                    {isTeacherLoading ? (
                      <span>Signing in…</span>
                    ) : (
                      <>
                        <span>Sign in</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                </form>

              </div>
            ) : (
              /* Authenticated Teacher Workstation */
              <div className="space-y-6 animate-in fade-in duration-200">
                
                {/* Teacher Top Bar */}
                <div className="bg-[#0F4C81] text-white p-6 rounded-3xl shadow-md flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-xl font-bold border border-amber-300">
                      👨‍🏫
                    </div>
                    <div>
                      <div className="text-amber-300 text-xs font-bold">
                        Teacher dashboard • ID: {loggedInTeacherInfo?.userId}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black">
                        Welcome, {loggedInTeacherInfo?.name || 'Teacher'}
                      </h2>
                      <p className="text-xs text-blue-100">
                        {STAFF_LABELS[loggedInTeacherInfo?.designation] || loggedInTeacherInfo?.designation} ({STAFF_LABELS[loggedInTeacherInfo?.subject] || loggedInTeacherInfo?.subject}) • GSSSS Kiyampur
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleTeacherLogout}
                      className="bg-red-500 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center space-x-1.5 shadow-xs"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  
                  {/* Class Filter Pills */}
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1.5">
                    <span className="text-xs font-bold text-slate-500 mr-1">Filter by class:</span>
                    {['All', '6th', '7th', '8th', '9th', '10th', '12th'].map(c => (
                      <button
                        key={c}
                        onClick={() => setSelectedClassFilter(c)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${selectedClassFilter === c ? 'bg-[#0F4C81] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                      >
                        {CLASS_LABELS[c] || c}
                      </button>
                    ))}
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input 
                      type="text" 
                      placeholder="Search by student name, ID, or parent..."
                      value={teacherSearchQuery}
                      onChange={(e) => setTeacherSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                  </div>

                </div>

                <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-900 flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-[#0F4C81]" />
                        Daily attendance
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Select a class, mark each student, and save. Records are stored by date.
                      </p>
                    </div>
                    <label className="text-xs font-semibold text-slate-600 flex items-center gap-2">
                      Attendance date
                      <input
                        type="date"
                        value={attendanceDate}
                        onChange={(event) => setAttendanceDate(event.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-800"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {ATTENDANCE_STATUSES.map(({ value, label }) => {
                      const count = teacherStudents.filter((student) => attendanceRecords[String(student['Student ID'])] === value).length;
                      const color = value === 'Present' ? 'text-emerald-700 bg-emerald-50' : value === 'Absent' ? 'text-rose-700 bg-rose-50' : 'text-amber-700 bg-amber-50';
                      return (
                        <span key={value} className={`rounded-full px-3 py-1.5 font-bold ${color}`}>
                          {count} {label}
                        </span>
                      );
                    })}
                    <span className="text-slate-500">{teacherStudents.length} students in the current list</span>
                  </div>

                  {attendanceError && (
                    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {attendanceError}
                    </div>
                  )}
                  {attendanceMessage && (
                    <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                      {attendanceMessage}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={selectedClassFilter === 'All' || attendanceLoading || teacherStudents.length === 0}
                      onClick={() => setAttendanceRecords((current) => ({
                        ...current,
                        ...Object.fromEntries(teacherStudents.map((student) => [String(student['Student ID']), 'Present']))
                      }))}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Mark listed students present
                    </button>
                    <button
                      type="button"
                      disabled={selectedClassFilter === 'All' || attendanceLoading || attendanceSaving}
                      onClick={saveAttendance}
                      className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A3357] disabled:opacity-50 flex items-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      {attendanceSaving ? 'Saving…' : `Save ${CLASS_LABELS[selectedClassFilter] || selectedClassFilter} attendance`}
                    </button>
                  </div>
                  {selectedClassFilter === 'All' && (
                    <p className="text-xs text-amber-700">Select one class above to edit or save attendance.</p>
                  )}
                </section>

                {/* 297 Students Data Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                          <th className="py-3 px-3 w-12 text-center">#</th>
                          <th className="py-3 px-3">Student ID</th>
                          <th className="py-3 px-3">Class</th>
                          <th className="py-3 px-3">Student name</th>
                          <th className="py-3 px-3">Parent name</th>
                          <th className="py-3 px-3">Date of birth</th>
                          <th className="py-3 px-3">Category</th>
                          <th className="py-3 px-3">Contact</th>
                          <th className="py-3 px-3">Attendance</th>
                          <th className="py-3 px-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {teacherStudents.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-8 text-center text-slate-400">
                              Loading students or no records match your search.
                            </td>
                          </tr>
                        ) : (
                          teacherStudents.map((s, idx) => (
                            <tr key={idx} className="hover:bg-blue-50/50 transition">
                              <td className="py-2.5 px-3 text-center text-slate-400">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C81]">{s['Student ID']}</td>
                              <td className="py-2.5 px-3">
                                <span className="bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                                  {CLASS_LABELS[s.Class] || s.Class} {s.Section ? `(${s.Section})` : ''}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900">{s.Name}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.FatherName}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.DOB}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.CasteCategory_Name || '—'}</td>
                              <td className="py-2.5 px-3 text-slate-600 font-mono">{s.ContactNo || '—'}</td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1">
                                  {ATTENDANCE_STATUSES.map(({ value, label, shortLabel }) => {
                                    const selected = attendanceRecords[String(s['Student ID'])] === value;
                                    const color = value === 'Present' ? 'bg-emerald-100 text-emerald-800' : value === 'Absent' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800';
                                    return (
                                      <button
                                        key={value}
                                        type="button"
                                        title={label}
                                        aria-label={`Mark ${s.Name} ${label.toLowerCase()}`}
                                        aria-pressed={selected}
                                        disabled={selectedClassFilter === 'All' || attendanceLoading}
                                        onClick={() => setAttendanceRecords((current) => ({ ...current, [String(s['Student ID'])]: value }))}
                                        className={`rounded px-2 py-1 text-[10px] font-bold disabled:opacity-40 ${selected ? color : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                                      >
                                        {shortLabel}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  onClick={() => setSelectedStudentProfile(s)}
                                  className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-[10px] font-bold px-2.5 py-1 rounded-lg transition"
                                >
                                  View profile
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 text-right">
                    {teacherStudents.length} student records
                  </div>
                </div>

                {/* Student Profile Dossier Modal */}
                {selectedStudentProfile && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
                      <div className="flex justify-between items-center border-b pb-3">
                        <div>
                          <h3 className="text-lg font-bold text-[#0F4C81]">Student profile</h3>
                          <p className="text-xs text-slate-500">Student ID: {selectedStudentProfile['Student ID']}</p>
                        </div>
                        <button onClick={() => setSelectedStudentProfile(null)} className="text-slate-400 hover:text-slate-600">
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Student name</span>
                          <strong>{selectedStudentProfile.Name}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Class and section</span>
                          <strong>{CLASS_LABELS[selectedStudentProfile.Class] || selectedStudentProfile.Class} ({selectedStudentProfile.Section || 'A'})</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Father's name</span>
                          <strong>{selectedStudentProfile.FatherName}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Mother's name</span>
                          <strong>{selectedStudentProfile.MotherName || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Date of birth</span>
                          <strong>{selectedStudentProfile.DOB}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Admission number</span>
                          <strong>{selectedStudentProfile.Admission_No || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Contact number</span>
                          <strong>{selectedStudentProfile.ContactNo || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Medium</span>
                          <strong>{selectedStudentProfile.Medium_Name || 'Punjabi'}</strong>
                        </div>
                        <div className="col-span-2 sm:col-span-3 bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Address</span>
                          <strong>{selectedStudentProfile.Cur_Address || 'Village Kiyampur, Amritsar'}</strong>
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          onClick={() => setSelectedStudentProfile(null)}
                          className="bg-[#0F4C81] text-white px-4 py-2 rounded-xl text-xs font-bold"
                        >
                          Close profile
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 5: FACULTY DIRECTORY (SEARCH-PROTECTED)              */}
        {/* ========================================================= */}
        {activeTab === 'staff' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="text-center max-w-xl mx-auto space-y-1">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Faculty directory
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Search for a teacher
              </h2>
              <p className="text-xs text-slate-500">
                Search by name, subject, or designation. Personal phone numbers are not shown here.
              </p>
            </div>

            {/* Search Input Box */}
            <div className="max-w-md mx-auto">
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
                <input 
                  type="text" 
                  value={facultySearchQuery}
                  onChange={(e) => {
                    setFacultySearchQuery(e.target.value);
                    setHasSearchedFaculty(true);
                  }}
                  placeholder="Enter a teacher name or subject..."
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
              <div className="flex items-center justify-center space-x-2 mt-2 text-xs text-slate-400">
                <span>Try:</span>
                {[
                  { label: 'English', query: 'English' },
                  { label: 'Math', query: 'Math' },
                  { label: 'Science', query: 'Science' },
                  { label: 'Teacher name', query: 'Amandeep' }
                ].map(({ label, query }) => (
                  <button
                    key={query}
                    type="button"
                    onClick={() => {
                      setFacultySearchQuery(query);
                      setHasSearchedFaculty(true);
                    }}
                    className="text-[#0F4C81] font-semibold hover:underline"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Results */}
            {hasSearchedFaculty && (
              <div className="space-y-4 pt-4 border-t">
                <div className="text-xs font-bold text-slate-500">
                  Search results: {filteredFaculty.length} staff members
                </div>

                {filteredFaculty.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    No staff found for “{facultySearchQuery}”. Try another search.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {filteredFaculty.map((t, idx) => (
                      <div key={idx} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-[#0F4C81] flex items-center justify-center font-bold">
                            {t.name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-slate-800">{t.name}</h4>
                            <span className="text-xs text-blue-700 font-semibold">{STAFF_LABELS[t.subject] || t.subject}</span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 flex justify-between">
                          <span>{STAFF_LABELS[t.designation] || t.designation}</span>
                          <span className="text-emerald-700 font-semibold">{STAFF_LABELS[t.status] || t.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 6: SMART FACILITIES & LABS                           */}
        {/* ========================================================= */}
        {activeTab === 'facilities' && (
          <div className="space-y-6">
            <div className="text-center max-w-xl mx-auto space-y-1">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Smart campus and learning spaces
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#0F4C81]">
                School facilities
              </h2>
              <p className="text-xs text-slate-500">
                Facilities supporting learning and student development at Kiyampur School
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  title: 'Smart classrooms',
                  desc: 'Digital learning materials and audio-visual resources support classroom learning.',
                  icon: Monitor,
                  badge: 'Digital learning'
                },
                {
                  title: 'Computer and ICT lab',
                  desc: 'A lab for learning computer use, digital skills, and technology.',
                  icon: Monitor,
                  badge: 'Computer education'
                },
                {
                  title: 'Science laboratory',
                  desc: 'Learning through practical activities in physics, chemistry, and biology.',
                  icon: Microscope,
                  badge: 'Practical learning'
                },
                {
                  title: 'School library',
                  desc: 'A space for reading textbooks, reference books, and Punjabi literature.',
                  icon: BookOpen,
                  badge: 'Reading'
                },
                {
                  title: 'Sports and playground',
                  desc: 'Opportunities to build fitness, teamwork, and participate in sports.',
                  icon: Trophy,
                  badge: 'Sports'
                },
                {
                  title: 'Midday meal',
                  desc: 'Midday meal and clean drinking water provisions under the applicable government scheme.',
                  icon: Building,
                  badge: 'Health and well-being'
                }
              ].map((f, i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F4C81] flex items-center justify-center">
                      <f.icon className="w-6 h-6" />
                    </div>
                    <span className="bg-[#0F4C81] text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                      {f.badge}
                    </span>
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-slate-800">{f.title}</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 7: NOTICES & CIRCULARS                               */}
        {/* ========================================================= */}
        {activeTab === 'notices' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                School notice board
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Notices and circulars
              </h2>
              <p className="text-xs text-slate-500">
                Updates from the school and Punjab School Education Board
              </p>
              <p className="text-xs text-amber-700">
                These are sample notices. Confirm official dates and details with the school.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notices.map((n) => (
                <div key={n.id} className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="bg-blue-100 text-[#0F4C81] font-bold px-2.5 py-0.5 rounded-full">
                      {n.badge}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">{n.date}</span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-800">{n.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 8: CONTACT US                                        */}
        {/* ========================================================= */}
        {activeTab === 'contact' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Contact information
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Contact Govt. Senior Secondary Smart School, Kiyampur
              </h2>
              <p className="text-xs text-slate-500">
                Contact the school office for assistance.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="flex items-start space-x-3">
                  <MapPin className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">School address:</strong>
                    <span className="text-slate-600">
                      Village and Post Office Kiyampur, Ajnala Block, Amritsar District, Punjab - 143102.
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Landmark className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">UDISE code and affiliation:</strong>
                    <span className="text-slate-600">
                      UDISE: 03020101002 • Punjab School Education Board
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Clock className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">Office hours:</strong>
                    <span className="text-slate-600">
                      Contact the school office to confirm current hours.
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Mail className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">School email:</strong>
                    <span className="text-slate-600">
                      Official email address is not yet confirmed.
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-blue-100 text-[#0F4C81] flex items-center justify-center mx-auto text-2xl">
                  📍
                </div>
                <h4 className="font-bold text-sm text-slate-800">Ajnala Education Block</h4>
                <p className="text-xs text-slate-500">
                  Located in Kiyampur village, Amritsar district.
                </p>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ---------------- 4. FOOTER ---------------- */}
      <footer className="bg-[#0A2540] text-slate-300 text-xs py-8 px-4 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 text-center sm:text-left">
          
          <div>
            <div className="text-white font-extrabold text-xs tracking-wide">
              Govt. Senior Secondary Smart School Kiyampur (Amritsar)
            </div>
            <div className="text-slate-400 text-[11px]">
              UDISE: 03020101002 • Department of School Education, Government of Punjab
            </div>
          </div>

          <div className="text-slate-400 text-[11px] font-medium">
            Student records and teacher tools are available only after secure sign-in.
          </div>

        </div>
      </footer>

    </div>
  );
}
