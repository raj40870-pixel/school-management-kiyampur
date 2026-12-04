import React, { useState, useEffect } from 'react';
import { 
  School, Search, Award, BookOpen, Users, Bell, Download, 
  Printer, CheckCircle2, AlertCircle, Shield, Lock, Unlock, 
  Phone, Mail, MapPin, ChevronRight, Filter, Edit3, Save, 
  FileSpreadsheet, ArrowLeft, ExternalLink, Calendar, Check,
  Sparkles, Clock, FileText, ChevronDown, GraduationCap, Building,
  LogOut, Eye, ArrowRight, X, Monitor, Microscope, Trophy
} from 'lucide-react';
import { SCHOOL_LOGO } from './logo_base64';

export default function App() {
  const [activeTab, setActiveTab] = useState('home'); // home, about, result, teacher, staff, facilities, notices, contact
  const [stats, setStats] = useState({ 
    totalStudents: 297, 
    totalTeachers: 20, 
    udiseCode: '03020101002',
    schoolName: 'Govt. Sen. Sec. Smart School, Kiyampur',
    punjabiName: 'ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ',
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

  // ---------------- FACULTY DIRECTORY SEARCH STATE ----------------
  const [teachersList, setTeachersList] = useState([]);
  const [facultySearchQuery, setFacultySearchQuery] = useState('');
  const [hasSearchedFaculty, setHasSearchedFaculty] = useState(false);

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

  // Handle Student Result & Login
  const handleSearchResult = async (e) => {
    if (e) e.preventDefault();
    const sid = searchStudentId.trim();
    const pwd = studentPassword.trim();

    if (!sid) {
      setResultError('ਕਿਰਪਾ ਕਰਕੇ Student ID ਜਾਂ Roll No ਦਰਜ ਕਰੋ (Please enter Student ID).');
      return;
    }

    setIsSearchingResult(true);
    setResultError('');
    setStudentResult(null);

    try {
      // Use auth endpoint if password entered, or result lookup
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          studentId: sid, 
          password: pwd || `Std@${sid.slice(-4)}` 
        })
      });

      const data = await res.json();
      if (data.success) {
        setStudentResult(data);
      } else {
        setResultError(data.message || 'ਕੋਈ ਵਿਦਿਆਰਥੀ ਰਿਕਾਰਡ ਨਹੀਂ ਮਿਲਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ Student ID ਅਤੇ Password ਦਰਜ ਕਰੋ।');
      }
    } catch {
      setResultError('ਸਰਵਰ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।');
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
      setTeacherAuthError('ਕਿਰਪਾ ਕਰਕੇ User ID / Mobile No ਅਤੇ Password ਦਰਜ ਕਰੋ।');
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
        setTeacherAuthError(data.message || 'ਗਲਤ User ID ਜਾਂ Password!');
      }
    } catch {
      setTeacherAuthError('ਸਰਵਰ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ।');
    } finally {
      setIsTeacherLoading(false);
    }
  };

  // Logout Teacher Workstation
  const handleTeacherLogout = () => {
    setIsTeacherAuthenticated(false);
    setTeacherToken('');
    setLoggedInTeacherInfo(null);
    setTeacherLoginId('');
    setTeacherPassword('');
    setSelectedStudentProfile(null);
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
            <span className="text-amber-300 font-bold tracking-wide">ਸਿੱਖਿਆ ਵਿਭਾਗ ਪੰਜਾਬ</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-200">Department of School Education, Punjab</span>
          </div>

          <div className="flex items-center space-x-4 text-slate-300 text-[11px]">
            <span>UDISE Code: <strong className="text-amber-300 font-mono">03020101002</strong></span>
            <span className="hidden sm:inline">Ajnala Block • Amritsar (Punjab) - 143102</span>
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
            onClick={() => setActiveTab('home')} 
            className="flex items-center space-x-3.5 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full border-2 border-[#0F4C81] overflow-hidden shadow-xs shrink-0 bg-white p-0.5">
              <img 
                src={SCHOOL_LOGO} 
                alt="Govt. School Kiyampur Crest" 
                className="w-full h-full object-cover rounded-full group-hover:scale-105 transition" 
              />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#E65100] uppercase tracking-wider flex items-center space-x-1.5">
                <span>ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ</span>
                <span className="bg-amber-100 text-amber-800 text-[9px] px-1.5 py-0.2 rounded font-semibold">Estd. 1954</span>
              </div>
              <h1 className="text-base sm:text-lg md:text-xl font-black text-[#0F4C81] tracking-tight leading-tight">
                GOVT. SEN. SEC. SMART SCHOOL KIYAMPUR
              </h1>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                District Amritsar, Punjab • Affiliated with Punjab School Education Board (Classes 6th to 12th)
              </p>
            </div>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden xl:flex items-center space-x-1 font-semibold text-xs text-slate-700">
            {[
              { id: 'home', label: 'Home' },
              { id: 'about', label: 'About School' },
              { id: 'result', label: '🎓 Student Results' },
              { id: 'teacher', label: '💻 Teacher Workstation' },
              { id: 'staff', label: 'Faculty Search' },
              { id: 'facilities', label: 'Smart Facilities' },
              { id: 'notices', label: 'Notices' },
              { id: 'contact', label: 'Contact' },
            ].map(item => (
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
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => { setActiveTab('result'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs flex items-center space-x-1.5 transition"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>Check Result</span>
            </button>
          </div>

        </div>

        {/* Mobile Horizontal Scrollable Nav */}
        <div className="xl:hidden flex overflow-x-auto py-2 px-3 space-x-2 bg-slate-50 border-t border-slate-200 text-xs font-semibold">
          {[
            { id: 'home', label: 'Home' },
            { id: 'about', label: 'About' },
            { id: 'result', label: '🎓 Results' },
            { id: 'teacher', label: '💻 Teacher' },
            { id: 'staff', label: 'Faculty' },
            { id: 'facilities', label: 'Facilities' },
            { id: 'notices', label: 'Notices' },
            { id: 'contact', label: 'Contact' },
          ].map(m => (
            <button
              key={m.id}
              onClick={() => setActiveTab(m.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${activeTab === m.id ? 'bg-[#0F4C81] text-white' : 'text-slate-700 bg-white border border-slate-200'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>

      {/* ---------------- 3. MAIN WEBPAGE BODY ---------------- */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">

        {/* ========================================================= */}
        {/* VIEW 1: HOME OVERVIEW                                     */}
        {/* ========================================================= */}
        {activeTab === 'home' && (
          <div className="space-y-8">
            
            {/* Hero Workstation Banner */}
            <div className="bg-gradient-to-r from-[#0F4C81] via-[#155A9C] to-[#1E6FB8] text-white rounded-3xl p-6 md:p-10 shadow-lg relative overflow-hidden">
              <div className="max-w-3xl space-y-4 relative z-10">
                <span className="inline-block bg-white/15 border border-white/20 text-amber-300 text-xs font-bold px-3.5 py-1 rounded-full">
                  ★ Official Punjab Smart School Web Portal • Session 2025-26
                </span>
                <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
                  Empowering Rural Excellence Through Smart Education
                </h2>
                <p className="text-blue-100 text-sm md:text-base leading-relaxed font-normal">
                  Government Senior Secondary Smart School, Kiyampur (Amritsar). Providing state-of-the-art digital smart classrooms, fully equipped science laboratories, authenticated student marksheets, and transparent evaluation systems.
                </p>
                <div className="pt-2 flex flex-wrap gap-3.5">
                  <button 
                    onClick={() => setActiveTab('result')}
                    className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-black px-6 py-3 rounded-xl shadow-md text-sm flex items-center space-x-2 transition"
                  >
                    <Award className="w-4 h-4" />
                    <span>Check Student Result / Marksheet</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('teacher')}
                    className="bg-white/15 hover:bg-white/25 text-white font-bold px-5 py-3 rounded-xl border border-white/30 text-sm flex items-center space-x-2 transition backdrop-blur-xs"
                  >
                    <Lock className="w-4 h-4 text-amber-300" />
                    <span>Teacher Management Workstation</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick 4 Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { emoji: '🎓', value: `${stats.totalStudents || 297}+`, label: 'Active Students Enrolled', color: 'text-[#0F4C81]' },
                { emoji: '👨‍🏫', value: `${stats.totalTeachers || 20}`, label: 'Verified Faculty Members', color: 'text-emerald-700' },
                { emoji: '📚', value: '6th – 12th', label: 'Classes & Streams (PSEB)', color: 'text-amber-700' },
                { emoji: '🏆', value: '100% Smart', label: 'Punjab Model Classrooms', color: 'text-purple-700' },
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
                    Student Result & Digital Marksheet Portal
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    Students can privately search and view their official PSEB examination marksheet, subject scores, percentage, and download a printable report card. <strong>Strictly search-protected — no open public data exposure.</strong>
                  </p>
                </div>
                <button 
                  onClick={() => setActiveTab('result')}
                  className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-2 transition shadow-xs"
                >
                  <span>Open Student Result Portal</span>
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
                    Teacher & Admin Workstation (Desktop View)
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    Dedicated workstation for teachers on laptops/PCs. Access the complete 297 student roster, filter by class (6th to 12th), inspect student dossiers, and check faculty records securely.
                  </p>
                </div>
                <button 
                  onClick={() => setActiveTab('teacher')}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-2 transition shadow-xs"
                >
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Open Teacher Workstation</span>
                </button>
              </div>

            </div>

            {/* School Notices & Principal's Note */}
            <div className="grid md:grid-cols-3 gap-6">
              
              <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <Bell className="w-5 h-5 text-[#0F4C81]" />
                    <span>School Announcements & Circulars</span>
                  </h3>
                  <button onClick={() => setActiveTab('notices')} className="text-xs text-[#0F4C81] font-bold hover:underline">
                    View All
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
                    <span>👨‍💼 Principal's Desk</span>
                  </h3>
                  <blockquote className="text-xs text-slate-600 italic leading-relaxed border-l-2 border-[#0F4C81] pl-3 py-1">
                    "Welcome to GSSSS Kiyampur. We take immense pride in providing digital smart classrooms, transparent evaluation, and disciplined holistic growth to students from Kiyampur and surrounding rural villages in Amritsar."
                  </blockquote>
                </div>
                <div className="pt-3 border-t border-slate-100 text-xs">
                  <div className="font-bold text-[#0F4C81]">Principal / Head of Institution</div>
                  <div className="text-slate-500">Govt. Sen. Sec. Smart School, Kiyampur</div>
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
                ਸਕੂਲ ਬਾਰੇ ਵਿਸਤਾਰਪੂਰਵਕ ਜਾਣਕਾਰੀ
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-[#0F4C81] mt-1">
                About Govt. Sen. Sec. Smart School, Kiyampur
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                UDISE Code: 03020101002 • Block: Ajnala • District: Amritsar (Punjab) - 143102
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <p>
                  Established in <strong>1954</strong>, Government Senior Secondary Smart School Kiyampur has served as a beacon of learning for rural youth in Amritsar district for over seven decades. Managed directly by the <strong>Department of School Education, Punjab</strong>, the institution provides co-educational schooling from <strong>Classes 6th to 12th</strong>.
                </p>
                <p>
                  Under the Punjab Government's flagship Smart School transformation program, the campus has been completely upgraded with modern Building as Learning Aid (BALA) architecture, high-speed fiber internet, computer-aided education labs, and interactive digital display panels.
                </p>
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-200 space-y-2">
                  <h4 className="font-bold text-xs text-[#0F4C81]">Institutional Highlights:</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                    <li>297 Active Enrolled Students across Classes 6th to 12th</li>
                    <li>20 Certified Master Cadre & Lecturer Faculty Members</li>
                    <li>100% Smart Digital Classrooms with Projector Integration</li>
                    <li>Library with 1,890+ Books and Literature References</li>
                    <li>Free Textbooks, Mid-Day Meal, and Govt Scholarships</li>
                  </ul>
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4 text-center">
                <div className="w-28 h-28 rounded-full bg-white mx-auto overflow-hidden shadow-md border-4 border-[#FFD54F]/50 p-1">
                  <img src={SCHOOL_LOGO} alt="School Crest" className="w-full h-full object-cover rounded-full" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">GSSSS KIYAMPUR</h3>
                  <p className="text-xs text-amber-600 font-bold">UDISE: 03020101002</p>
                  <p className="text-xs text-slate-500 mt-1">Affiliated with Punjab School Education Board (PSEB)</p>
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
                  Student Examination Result Portal
                </h2>
                <p className="text-xs text-slate-500">
                  ਵਿਦਿਆਰਥੀ ਆਪਣਾ ਨਤੀਜਾ ਦੇਖਣ ਲਈ Student ID ਅਤੇ Password ਦਰਜ ਕਰਨ (Privacy Protected)
                </p>
              </div>

              <form onSubmit={handleSearchResult} className="space-y-4 max-w-md mx-auto">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Student ID or Registration No:
                  </label>
                  <input 
                    type="text" 
                    required
                    value={searchStudentId}
                    onChange={(e) => setSearchStudentId(e.target.value)}
                    placeholder="e.g. 12157106 or 12157246..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Assigned Password:
                  </label>
                  <div className="relative">
                    <input
                      type={showStudentPassword ? 'text' : 'password'}
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      placeholder="Enter password from credentials PDF"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 pr-11 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0F4C81]"
                      aria-label={showStudentPassword ? 'Hide password' : 'Show password'}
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
                    <span>Searching Record...</span>
                  ) : (
                    <>
                      <span>Find & View Marksheet</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

              </form>

            </div>

            {/* Display Marksheet Result when Found */}
            {studentResult && (
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 animate-in fade-in zoom-in-95 duration-200">
                
                {/* Header Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                      VERIFIED RESULT FOUND
                    </span>
                    <h3 className="text-xl font-black text-[#0F4C81] mt-1">
                      {studentResult.student.Name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Class: {studentResult.student.Class} ({studentResult.student.Section || 'A'}) • Roll No: {studentResult.student.Sno} • Student ID: {studentResult.student['Student ID']}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => window.print()}
                      className="bg-[#0F4C81] text-white hover:bg-[#0A3357] text-xs font-bold px-4 py-2 rounded-xl shadow-xs flex items-center space-x-1.5 transition"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print Marksheet</span>
                    </button>
                    <button
                      onClick={() => setStudentResult(null)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-xl transition"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Marksheet Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#0F4C81] text-white text-xs">
                        <th className="py-3 px-4 font-bold">Subject Code & Name</th>
                        <th className="py-3 px-4 font-bold text-center">Max Marks</th>
                        <th className="py-3 px-4 font-bold text-center">Marks Obtained</th>
                        <th className="py-3 px-4 font-bold text-center">Grade</th>
                        <th className="py-3 px-4 font-bold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {studentResult.results.subjects.map((sub, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                          <td className="py-2.5 px-4 font-semibold text-slate-800">{sub.name}</td>
                          <td className="py-2.5 px-4 text-center text-slate-600 font-mono">{sub.max}</td>
                          <td className="py-2.5 px-4 text-center font-bold text-[#0F4C81] font-mono">{sub.obtained}</td>
                          <td className="py-2.5 px-4 text-center font-bold text-emerald-700">{sub.grade}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              Pass
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-bold text-slate-800 border-t-2 border-slate-300">
                        <td className="py-3 px-4">Grand Total</td>
                        <td className="py-3 px-4 text-center font-mono">{studentResult.results.maxTotal}</td>
                        <td className="py-3 px-4 text-center font-mono text-base text-[#0F4C81]">
                          {studentResult.results.totalObtained}
                        </td>
                        <td className="py-3 px-4 text-center text-emerald-700">{studentResult.results.grade}</td>
                        <td className="py-3 px-4 text-center text-xs text-emerald-700">
                          {studentResult.results.percentage}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Personal Profile Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Father's Name</span>
                    <strong className="text-slate-800">{studentResult.student.FatherName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Mother's Name</span>
                    <strong className="text-slate-800">{studentResult.student.MotherName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Date of Birth</span>
                    <strong className="text-slate-800">{studentResult.student.DOB}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Admission No</span>
                    <strong className="text-slate-800">{studentResult.student.Admission_No || '—'}</strong>
                  </div>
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
                    Teacher & Admin Workstation Login
                  </h3>
                  <p className="text-xs text-slate-500">
                    Enter Teacher User ID / Mobile Number and Password (ਅਧਿਆਪਕ ਲੌਗਇਨ)
                  </p>
                </div>

                <form onSubmit={handleTeacherLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      User ID or Registered Mobile No:
                    </label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. 107220749 or 8544957379"
                      value={teacherLoginId}
                      onChange={(e) => setTeacherLoginId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81] font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Staff Password:
                    </label>
                    <div className="relative">
                      <input
                        type={showTeacherPassword ? 'text' : 'password'}
                        required
                        placeholder="Enter password from credentials PDF"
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
                      <span>Authenticating...</span>
                    ) : (
                      <>
                        <span>Unlock Workstation</span>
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
                        Staff Workstation Active • User ID: {loggedInTeacherInfo?.userId || '107220749'}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black">
                        Welcome, {loggedInTeacherInfo?.name || 'Staff Member'}
                      </h2>
                      <p className="text-xs text-blue-100">
                        {loggedInTeacherInfo?.designation} ({loggedInTeacherInfo?.subject}) • GSSSS Kiyampur
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleTeacherLogout}
                      className="bg-red-500 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center space-x-1.5 shadow-xs"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Lock Workstation</span>
                    </button>
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  
                  {/* Class Filter Pills */}
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1.5">
                    <span className="text-xs font-bold text-slate-500 mr-1">Class Filter:</span>
                    {['All', '6th', '7th', '8th', '9th', '10th', '12th'].map(c => (
                      <button
                        key={c}
                        onClick={() => setSelectedClassFilter(c)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${selectedClassFilter === c ? 'bg-[#0F4C81] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input 
                      type="text" 
                      placeholder="Search student by name, ID, father..."
                      value={teacherSearchQuery}
                      onChange={(e) => setTeacherSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                  </div>

                </div>

                {/* 297 Students Data Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                          <th className="py-3 px-3 w-12 text-center">#</th>
                          <th className="py-3 px-3">Student ID</th>
                          <th className="py-3 px-3">Class</th>
                          <th className="py-3 px-3">Student Name</th>
                          <th className="py-3 px-3">Father's Name</th>
                          <th className="py-3 px-3">DOB</th>
                          <th className="py-3 px-3">Category</th>
                          <th className="py-3 px-3">Contact</th>
                          <th className="py-3 px-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {teacherStudents.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-8 text-center text-slate-400">
                              Loading or no students matching criteria...
                            </td>
                          </tr>
                        ) : (
                          teacherStudents.map((s, idx) => (
                            <tr key={idx} className="hover:bg-blue-50/50 transition">
                              <td className="py-2.5 px-3 text-center text-slate-400">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C81]">{s['Student ID']}</td>
                              <td className="py-2.5 px-3">
                                <span className="bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                                  {s.Class} {s.Section ? `(${s.Section})` : ''}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900">{s.Name}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.FatherName}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.DOB}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.CasteCategory_Name || '—'}</td>
                              <td className="py-2.5 px-3 text-slate-600 font-mono">{s.ContactNo || '—'}</td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  onClick={() => setSelectedStudentProfile(s)}
                                  className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-[10px] font-bold px-2.5 py-1 rounded-lg transition"
                                >
                                  View Dossier
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 text-right">
                    Showing {teacherStudents.length} student records
                  </div>
                </div>

                {/* Student Profile Dossier Modal */}
                {selectedStudentProfile && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
                      <div className="flex justify-between items-center border-b pb-3">
                        <div>
                          <h3 className="text-lg font-bold text-[#0F4C81]">Complete Student Dossier</h3>
                          <p className="text-xs text-slate-500">ID: {selectedStudentProfile['Student ID']}</p>
                        </div>
                        <button onClick={() => setSelectedStudentProfile(null)} className="text-slate-400 hover:text-slate-600">
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Student Name</span>
                          <strong>{selectedStudentProfile.Name}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Class & Section</span>
                          <strong>{selectedStudentProfile.Class} ({selectedStudentProfile.Section || 'A'})</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Father's Name</span>
                          <strong>{selectedStudentProfile.FatherName}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Mother's Name</span>
                          <strong>{selectedStudentProfile.MotherName || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">DOB</span>
                          <strong>{selectedStudentProfile.DOB}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Admission No</span>
                          <strong>{selectedStudentProfile.Admission_No || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Contact No</span>
                          <strong>{selectedStudentProfile.ContactNo || '—'}</strong>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Medium</span>
                          <strong>{selectedStudentProfile.Medium_Name || 'Punjabi'}</strong>
                        </div>
                        <div className="col-span-2 sm:col-span-3 bg-slate-50 p-2.5 rounded-lg">
                          <span className="text-slate-400 block text-[10px]">Permanent Address</span>
                          <strong>{selectedStudentProfile.Cur_Address || 'Village Kiyampur, Amritsar'}</strong>
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          onClick={() => setSelectedStudentProfile(null)}
                          className="bg-[#0F4C81] text-white px-4 py-2 rounded-xl text-xs font-bold"
                        >
                          Close Dossier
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
                ਅਧਿਆਪਕ ਸਰਚ ਪੋਰਟਲ
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Faculty & Teacher Directory Search
              </h2>
              <p className="text-xs text-slate-500">
                Search verified teachers by Name, Subject, or Designation (Privacy Protected - No personal phone numbers displayed)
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
                  placeholder="Type teacher name or subject (e.g. English, Math, Science)..."
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
              <div className="flex items-center justify-center space-x-2 mt-2 text-xs text-slate-400">
                <span>Try searching:</span>
                {['English', 'Math', 'Science', 'Amandeep'].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setFacultySearchQuery(s);
                      setHasSearchedFaculty(true);
                    }}
                    className="text-[#0F4C81] font-semibold hover:underline"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Results */}
            {hasSearchedFaculty && (
              <div className="space-y-4 pt-4 border-t">
                <div className="text-xs font-bold text-slate-500">
                  Search Results ({filteredFaculty.length} matching staff):
                </div>

                {filteredFaculty.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    No teacher found matching "{facultySearchQuery}". Try another keyword.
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
                            <span className="text-xs text-blue-700 font-semibold">{t.subject}</span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 flex justify-between">
                          <span>{t.designation}</span>
                          <span className="text-emerald-700 font-semibold">{t.status}</span>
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
                ਸਮਾਰਟ ਕੈਂਪਸ ਅਤੇ ਲੈਬਾਰਟਰੀਆਂ
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#0F4C81]">
                Smart School Infrastructure & Facilities
              </h2>
              <p className="text-xs text-slate-500">
                Modern 21st-century educational tools empowering rural students at GSSSS Kiyampur
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  title: 'Smart Classrooms',
                  punjabiTitle: 'ਸਮਾਰਟ ਕਲਾਸਰੂਮ',
                  desc: 'All classrooms from 6th to 12th equipped with multimedia interactive projectors and Punjab Educare digital syllabus.',
                  icon: Monitor,
                  badge: '100% Digital'
                },
                {
                  title: 'CAL & ICT Computer Lab',
                  punjabiTitle: 'ਕੰਪਿਊਟਰ ਲੈਬ',
                  desc: 'High-speed networked computer workstations allowing every student hands-on software and coding literacy.',
                  icon: Monitor,
                  badge: 'High-Tech'
                },
                {
                  title: 'Science Laboratories',
                  punjabiTitle: 'ਵਿਗਿਆਨ ਲੈਬਾਰਟਰੀ',
                  desc: 'Fully equipped physics, chemistry, and biology apparatus for regular practical sessions.',
                  icon: Microscope,
                  badge: 'Practical Setup'
                },
                {
                  title: 'School Library & Reading Room',
                  punjabiTitle: 'ਲਾਇਬ੍ਰੇਰੀ',
                  desc: 'Stocked with 1,890+ reference books, Punjabi literature, encyclopedias, and educational journals.',
                  icon: BookOpen,
                  badge: '1,890+ Books'
                },
                {
                  title: 'Athletics & Sports Ground',
                  punjabiTitle: 'ਖੇਡ ਮੈਦਾਨ',
                  desc: 'Outdoor sports fields for volleyball, kho-kho, athletics, badminton, and annual district tournaments.',
                  icon: Trophy,
                  badge: 'Sports & Games'
                },
                {
                  title: 'Hygienic Mid-Day Meal',
                  punjabiTitle: 'ਪੌਸ਼ਟਿਕ ਭੋਜਨ',
                  desc: 'Clean RO drinking water points and fresh hot nutritious mid-day meals prepared daily under strict hygiene.',
                  icon: Building,
                  badge: 'Clean & Green'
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
                    <span className="text-xs font-bold text-amber-600 block">{f.punjabiTitle}</span>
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
                ਸਕੂਲ ਨੋਟਿਸ ਬੋਰਡ
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Official School Circulars & Notifications
              </h2>
              <p className="text-xs text-slate-500">
                Department of School Education & PSEB Examination Updates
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
                ਸੰਪਰਕ ਜਾਣਕਾਰੀ
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">
                Contact Govt. Sen. Sec. Smart School, Kiyampur
              </h2>
              <p className="text-xs text-slate-500">
                Get in touch with school administration, principal office, or examination branch
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="flex items-start space-x-3">
                  <MapPin className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">School Address:</strong>
                    <span className="text-slate-600">
                      Village & Post Office Kiyampur, Block Ajnala, District Amritsar, Punjab - 143102.
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Landmark className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">UDISE Code & Affiliation:</strong>
                    <span className="text-slate-600">
                      UDISE: 03020101002 • Punjab School Education Board (PSEB)
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Clock className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">Office Timings:</strong>
                    <span className="text-slate-600">
                      Monday to Saturday: 8:00 AM – 2:00 PM (Sunday Closed)
                    </span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Mail className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">Official Email:</strong>
                    <span className="text-slate-600">
                      gssss.kiyampur@punjab.gov.in
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-blue-100 text-[#0F4C81] flex items-center justify-center mx-auto text-2xl">
                  📍
                </div>
                <h4 className="font-bold text-sm text-slate-800">Ajnala Educational Block</h4>
                <p className="text-xs text-slate-500">
                  Located conveniently in Kiyampur village, Amritsar district, easily accessible via rural link roads.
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
              GOVT. SEN. SEC. SMART SCHOOL KIYAMPUR (AMRITSAR)
            </div>
            <div className="text-slate-400 text-[11px]">
              UDISE: 03020101002 • Department of School Education, Government of Punjab
            </div>
          </div>

          <div className="text-slate-400 text-[11px] font-medium">
            Official Credentials PDF: <span className="text-amber-300 font-mono">GSSSS_Kiyampur_Official_Login_Credentials.pdf</span> (Saved on Desktop)
          </div>

        </div>
      </footer>

    </div>
  );
}
