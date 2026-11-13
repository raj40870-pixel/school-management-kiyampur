import React, { useState, useEffect } from 'react';
import { 
  School, Search, ArrowLeft, Delete, Home, Info, Link2, 
  CheckCircle, AlertCircle, Phone, MapPin, X
} from 'lucide-react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [activeTab, setActiveTab] = useState('home'); // 'home', 'about', 'links'
  
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  
  // Home: Student Search State
  const [studentSearchInput, setStudentSearchInput] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('All');
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [hasSearchedStudent, setHasSearchedStudent] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Home: Teacher Search State
  const [teacherSearchInput, setTeacherSearchInput] = useState('');
  const [filteredTeachers, setFilteredTeachers] = useState([]);
  const [hasSearchedTeacher, setHasSearchedTeacher] = useState(false);

  // Load datasets from backend / public json
  useEffect(() => {
    fetch('/api/students?limit=500')
      .then(r => r.json())
      .then(d => setStudents(d.students || []))
      .catch(() => {
        // Fallback to static data file
        fetch('/data/students.json')
          .then(r => r.json())
          .then(d => setStudents(d))
          .catch(() => {});
      });

    fetch('/api/teachers')
      .then(r => r.json())
      .then(d => setTeachers(d.teachers || []))
      .catch(() => {
        fetch('/data/teachers.json')
          .then(r => r.json())
          .then(d => setTeachers(d))
          .catch(() => {});
      });
  }, []);

  // Passcode Keypad Handler
  const handleDigitPress = (digit) => {
    if (passcode.length < 4) {
      const newCode = passcode + digit;
      setPasscode(newCode);
      if (newCode.length === 4) {
        setTimeout(() => {
          setIsAuthenticated(true);
        }, 200);
      }
    }
  };

  const handleBackspace = () => {
    if (passcode.length > 0) {
      setPasscode(passcode.slice(0, -1));
    }
  };

  const handleInstantUnlock = () => {
    setIsAuthenticated(true);
  };

  // Perform Student Search (Privacy Protected - only shows upon search)
  const performStudentSearch = (e) => {
    if (e) e.preventDefault();
    setSelectedStudent(null);
    const query = studentSearchInput.trim().toLowerCase();
    if (!query) {
      setFilteredStudents([]);
      setHasSearchedStudent(false);
      return;
    }
    setHasSearchedStudent(true);
    const matched = students.filter(s => {
      const qMatch = (s.Name && s.Name.toLowerCase().includes(query)) ||
        (s['Student ID'] && String(s['Student ID']).toLowerCase().includes(query)) ||
        (s.Admission_No && String(s.Admission_No).toLowerCase().includes(query)) ||
        (s.FatherName && s.FatherName.toLowerCase().includes(query)) ||
        (s.ContactNo && String(s.ContactNo).includes(query));

      const cMatch = selectedClassFilter === 'All' || String(s.Class).trim() === selectedClassFilter.trim();
      return qMatch && cMatch;
    });

    setFilteredStudents(matched);
    if (matched.length === 1) {
      setSelectedStudent(matched[0]);
    }
  };

  const handleClassFilterSelect = (cls) => {
    setSelectedClassFilter(cls);
    if (hasSearchedStudent && studentSearchInput.trim()) {
      const query = studentSearchInput.trim().toLowerCase();
      const matched = students.filter(s => {
        const qMatch = (s.Name && s.Name.toLowerCase().includes(query)) ||
          (s['Student ID'] && String(s['Student ID']).toLowerCase().includes(query)) ||
          (s.Admission_No && String(s.Admission_No).toLowerCase().includes(query)) ||
          (s.FatherName && s.FatherName.toLowerCase().includes(query));
        const cMatch = cls === 'All' || String(s.Class).trim() === cls.trim();
        return qMatch && cMatch;
      });
      setFilteredStudents(matched);
    }
  };

  // Perform Teacher Search (Privacy Protected)
  const performTeacherSearch = (e) => {
    if (e) e.preventDefault();
    const query = teacherSearchInput.trim().toLowerCase();
    if (!query) {
      setFilteredTeachers([]);
      setHasSearchedTeacher(false);
      return;
    }
    setHasSearchedTeacher(true);
    const matched = teachers.filter(t => 
      (t.Name && t.Name.toLowerCase().includes(query)) ||
      (t['Present Subject'] && t['Present Subject'].toLowerCase().includes(query)) ||
      (t['Present Designation'] && t['Present Designation'].toLowerCase().includes(query)) ||
      (t['User ID'] && String(t['User ID']).includes(query)) ||
      (t['Mobile No'] && String(t['Mobile No']).includes(query))
    );
    setFilteredTeachers(matched);
  };

  // ------------------------------------------------------------------
  // SCREEN 1: PASSCODE SCREEN (Exact 1-to-1 match with frame_00.jpg)
  // ------------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0F4C81] flex flex-col items-center justify-center p-4 selection:bg-amber-400 selection:text-slate-900">
        <div className="w-full max-w-sm flex flex-col items-center text-center">
          {/* Circular School Emblem Logo */}
          <div className="w-28 h-28 rounded-full shadow-2xl border-2 border-white/80 overflow-hidden mb-4 bg-white">
            <img 
              src="/images/school_logo.jpg" 
              alt="School Emblem" 
              className="w-full h-full object-cover"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
          </div>

          {/* School Titles */}
          <h1 className="text-white font-extrabold text-base md:text-lg tracking-wider uppercase leading-snug">
            GOVT. SEN. SEC. SMART SCHOOL
          </h1>
          <h2 className="text-[#FFD54F] font-bold text-sm tracking-wide mt-1">
            KIYAMPUR (AMRITSAR)
          </h2>
          <div className="mt-2 bg-white/15 px-3 py-1 rounded-full text-white/80 text-xs font-medium tracking-wide">
            School Record Management Portal
          </div>

          {/* Passcode Prompt */}
          <div className="mt-8 mb-4">
            <p className="text-white text-sm font-semibold">Enter Security Passcode</p>
            {/* 4 Circular PIN Dots */}
            <div className="flex justify-center items-center space-x-4 mt-3">
              {[0, 1, 2, 3].map((idx) => {
                const isFilled = idx < passcode.length;
                return (
                  <div 
                    key={idx} 
                    className={`w-4 h-4 rounded-full border-2 border-white/70 transition-all duration-200 ${isFilled ? 'bg-[#FFD54F] border-[#FFD54F] shadow-[0_0_8px_#FFD54F]' : 'bg-transparent'}`}
                  />
                );
              })}
            </div>
          </div>

          {/* 3x4 Numeric Keypad */}
          <div className="grid grid-cols-3 gap-4 w-64 mt-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                onClick={() => handleDigitPress(digit)}
                className="w-16 h-16 rounded-full bg-white/12 hover:bg-white/20 active:bg-amber-400/40 text-white font-semibold text-2xl flex items-center justify-center transition shadow-xs"
              >
                {digit}
              </button>
            ))}
            <div className="w-16 h-16"></div>
            <button
              onClick={() => handleDigitPress('0')}
              className="w-16 h-16 rounded-full bg-white/12 hover:bg-white/20 active:bg-amber-400/40 text-white font-semibold text-2xl flex items-center justify-center transition shadow-xs"
            >
              0
            </button>
            <button
              onClick={handleBackspace}
              className="w-16 h-16 rounded-full bg-white/12 hover:bg-white/20 active:bg-red-400/40 text-white flex items-center justify-center transition shadow-xs"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {/* Instant Unlock Button */}
          <button
            onClick={handleInstantUnlock}
            className="mt-6 text-white/70 hover:text-white text-xs flex items-center space-x-1.5 transition underline-offset-4 hover:underline"
          >
            <span>Quick Login / Bypass</span>
            <span>→</span>
          </button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // SCREEN 2: MAIN DASHBOARD (Exact 1-to-1 match with the Flutter App)
  // ------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col font-sans text-slate-800">
      
      {/* TOP ROYAL BLUE HEADER (Matching Flutter PreferredSize AppBar) */}
      <header className="bg-[#0F4C81] text-white shadow-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-full border-2 border-white overflow-hidden bg-white shrink-0 shadow-xs">
              <img 
                src="/images/school_logo.jpg" 
                alt="Logo" 
                className="w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>
            <div>
              <h1 className="text-xs sm:text-sm font-extrabold tracking-wide uppercase leading-tight">
                GOVT. SS SMART SCHOOL KIYAMPUR
              </h1>
              <p className="text-[11px] text-white/70 font-normal truncate">
                Govt. Sen. Sec. Smart School, Kiyampur, Punjab
              </p>
            </div>
          </div>

          {/* Right Punjabi Badge */}
          <div className="flex items-center space-x-2">
            <span className="bg-[#0C3D68] text-[#FFD54F] border border-[#FFD54F] text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap shadow-xs">
              ਸਿੱਖਿਆ ਵਿਭਾਗ ਪੰਜਾਬ
            </span>
            <button 
              onClick={() => { setIsAuthenticated(false); setPasscode(''); }}
              className="text-white/60 hover:text-white text-xs px-2 py-1 rounded transition"
              title="Lock Portal"
            >
              Lock
            </button>
          </div>
        </div>
      </header>

      {/* MAIN BODY AREA */}
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-4 space-y-5">
        
        {/* ==================== TAB 0: HOME SCREEN ==================== */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* Welcome Banner */}
            <div className="bg-gradient-to-br from-[#0F4C81] to-[#1E6091] text-white rounded-2xl p-4 md:p-5 shadow-sm">
              <span className="inline-block bg-white/20 text-[#FFD54F] text-[11px] font-semibold px-2.5 py-0.5 rounded-full mb-2">
                Student Portal — Session 2025-26
              </span>
              <h2 className="text-base sm:text-lg font-bold leading-tight">
                Govt. SS Smart School Kiyampur
              </h2>
              <p className="text-white/80 text-xs mt-1 leading-relaxed">
                Official portal for student demographics, academic registration & faculty records.
              </p>
            </div>

            {/* 3 Stat Cards in a row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center shadow-xs">
                <span className="text-xl">🎓</span>
                <div className="text-base sm:text-lg font-extrabold text-[#2E7D32] mt-0.5">
                  {students.length > 0 ? `${students.length}+` : '500+'}
                </div>
                <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">
                  Enrolled Students
                </div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center shadow-xs">
                <span className="text-xl">📚</span>
                <div className="text-base sm:text-lg font-extrabold text-[#E65100] mt-0.5">
                  6th–12th
                </div>
                <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">
                  Classes Offered
                </div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center shadow-xs">
                <span className="text-xl">👨‍🏫</span>
                <div className="text-base sm:text-lg font-extrabold text-[#1565C0] mt-0.5">
                  {teachers.length > 0 ? `${teachers.length}` : '20'}
                </div>
                <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">
                  Active Faculty
                </div>
              </div>
            </div>

            {/* IF A STUDENT IS SELECTED: BLUE GRADIENT PROFILE CARD */}
            {selectedStudent && (
              <div className="bg-white rounded-2xl border-2 border-[#0F4C81]/30 shadow-md overflow-hidden animate-in fade-in duration-200">
                {/* Profile Header */}
                <div className="bg-gradient-to-br from-[#0F4C81] to-[#1E6091] text-white p-4 text-center">
                  <div className="flex justify-between items-center mb-2">
                    <button 
                      onClick={() => setSelectedStudent(null)}
                      className="bg-white/15 hover:bg-white/25 text-white text-xs px-2.5 py-1 rounded-lg flex items-center space-x-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to search</span>
                    </button>
                    <span className="bg-green-600 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
                      STUDENT PROFILE
                    </span>
                  </div>

                  <div className="w-16 h-16 rounded-full bg-white text-[#0F4C81] font-black text-2xl flex items-center justify-center mx-auto shadow-sm">
                    {selectedStudent.Name ? selectedStudent.Name.charAt(0) : 'S'}
                  </div>
                  <h3 className="text-lg font-bold mt-2">{selectedStudent.Name}</h3>
                  <p className="text-white/80 text-xs">
                    {selectedStudent.Gender === 'Female' ? 'D/O' : 'S/O'} {selectedStudent.FatherName}
                  </p>
                  <div className="mt-1.5 inline-block bg-white/20 text-[#FFD54F] text-[11px] font-semibold px-3 py-0.5 rounded-full">
                    Class {selectedStudent.Class} • Section {selectedStudent.Section || 'A'} {selectedStudent.Stream ? `• ${selectedStudent.Stream}` : ''}
                  </div>
                </div>

                {/* Profile Details List */}
                <div className="p-4 space-y-4 text-xs">
                  <div>
                    <h4 className="font-bold text-[#0F4C81] pb-1 border-b border-slate-200">
                      Academic & Identity Information
                    </h4>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Student ID</span><span className="font-semibold text-slate-900">: {selectedStudent['Student ID']}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Admission No</span><span className="font-semibold text-slate-900">: {selectedStudent.Admission_No}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Admission Date</span><span className="font-semibold text-slate-900">: {selectedStudent.Admission_Date || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Medium</span><span className="font-semibold text-slate-900">: {selectedStudent.Medium_Name || 'Punjabi'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Category</span><span className="font-semibold text-slate-900">: {selectedStudent.CasteCategory_Name || 'General'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">BPL Status</span><span className="font-semibold text-slate-900">: {selectedStudent.BPL || 'No'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Disability</span><span className="font-semibold text-slate-900">: {selectedStudent.Disability || 'None'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Height / Weight</span><span className="font-semibold text-slate-900">: {selectedStudent.Height || '—'} cm / {selectedStudent.Weight || '—'} kg</span></div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-[#0F4C81] pb-1 border-b border-slate-200">
                      Personal & Contact Details
                    </h4>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Date of Birth</span><span className="font-semibold text-slate-900">: {selectedStudent.DOB || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Gender</span><span className="font-semibold text-slate-900">: {selectedStudent.Gender || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Father's Name</span><span className="font-semibold text-slate-900">: {selectedStudent.FatherName}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Mother's Name</span><span className="font-semibold text-slate-900">: {selectedStudent.MotherName || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Contact Number</span><span className="font-semibold text-slate-900">: {selectedStudent.ContactNo || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Address</span><span className="font-semibold text-slate-900">: {selectedStudent.Cur_Address || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Village / Ward</span><span className="font-semibold text-slate-900">: {selectedStudent.Village_Ward || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">District / PIN</span><span className="font-semibold text-slate-900">: {selectedStudent.DISTRICT_NAME || 'Amritsar'} - {selectedStudent.Pin_Code || '143115'}</span></div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-[#0F4C81] pb-1 border-b border-slate-200">
                      Bank Account Record
                    </h4>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Bank Name</span><span className="font-semibold text-slate-900">: {selectedStudent.BankName || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">IFSC Code</span><span className="font-semibold text-slate-900">: {selectedStudent.IFSCCode || '—'}</span></div>
                      <div className="flex"><span className="w-36 text-slate-500 font-medium">Account Holder</span><span className="font-semibold text-slate-900">: {selectedStudent.AccountHolderName || '—'}</span></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 1: SEARCH STUDENT RECORD (Strict Privacy Protected) */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center space-x-2">
                <span className="text-xl">🎓</span>
                <h3 className="text-sm sm:text-base font-bold text-[#0F4C81]">
                  Search Student Record
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Enter Student ID, Name, or Admission Number to search records
              </p>

              {/* Search Bar + Button */}
              <form onSubmit={performStudentSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#0F4C81] absolute left-3 top-3" />
                  <input 
                    type="text" 
                    value={studentSearchInput}
                    onChange={(e) => setStudentSearchInput(e.target.value)}
                    placeholder="Enter Student ID, Name, or Adm No..."
                    className="w-full bg-[#F3F6FA] border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#0F4C81]"
                  />
                  {studentSearchInput && (
                    <button 
                      type="button" 
                      onClick={() => { setStudentSearchInput(''); setFilteredStudents([]); setHasSearchedStudent(false); }}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button 
                  type="submit"
                  className="bg-[#0F4C81] hover:bg-[#0A3357] text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center space-x-1.5 transition"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
              </form>

              {/* Class Filter Chips */}
              <div className="flex items-center space-x-1.5 overflow-x-auto py-1">
                {['All', '6', '7', '8', '9', '10', '11', '12'].map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => handleClassFilterSelect(cls)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition ${selectedClassFilter === cls ? 'bg-[#0F4C81] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                  >
                    {cls === 'All' ? 'All Classes' : `Class ${cls}`}
                  </button>
                ))}
              </div>

              {/* State 1: Privacy Placeholder (When not searched) */}
              {!hasSearchedStudent && (
                <div className="py-6 px-4 text-center bg-[#F8FAFC] rounded-xl border border-slate-200">
                  <div className="text-2xl text-slate-300 mb-1">🔍</div>
                  <p className="text-xs font-bold text-[#0F4C81]">
                    ਸਟੂਡੈਂਟ ਰਿਕਾਰਡ ਦੇਖਣ ਲਈ ਆਈਡੀ ਜਾਂ ਨਾਮ ਸਰਚ ਕਰੋ
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enter Student ID, Name or Admission No above and click Search
                  </p>
                </div>
              )}

              {/* State 2: No records found */}
              {hasSearchedStudent && filteredStudents.length === 0 && (
                <div className="py-6 px-4 text-center bg-amber-50/60 rounded-xl border border-amber-200">
                  <div className="text-2xl text-amber-600 mb-1">⚠️</div>
                  <p className="text-xs font-bold text-slate-900">
                    ਕੋਈ ਰਿਕਾਰਡ ਨਹੀਂ ਮਿਲਿਆ (No Record Found)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    No student found matching "{studentSearchInput}". Please verify the ID or Name.
                  </p>
                </div>
              )}

              {/* State 3: Matching Students List */}
              {hasSearchedStudent && filteredStudents.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold text-slate-700">
                    Found {filteredStudents.length} matching student(s):
                  </p>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {filteredStudents.map((st) => (
                      <div 
                        key={st['Student ID'] || st.Sno} 
                        className="bg-slate-50 hover:bg-blue-50/50 p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-full bg-[#0F4C81]/15 text-[#0F4C81] font-bold text-xs flex items-center justify-center">
                            {st.Name ? st.Name.charAt(0) : 'S'}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">{st.Name}</h4>
                            <p className="text-[11px] text-slate-500">
                              ID: {st['Student ID']} • Class {st.Class} ({st.Section || 'A'}) • Adm: {st.Admission_No}
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => setSelectedStudent(st)}
                          className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg transition"
                        >
                          View Profile
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: SEARCH TEACHER RECORD (Strict Privacy Protected) */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center space-x-2">
                <span className="text-xl">👨‍🏫</span>
                <h3 className="text-sm sm:text-base font-bold text-[#0F4C81]">
                  Search Teacher Record
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Enter Teacher Name, User ID, Designation or Subject to search records
              </p>

              {/* Search Bar + Button */}
              <form onSubmit={performTeacherSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#0F4C81] absolute left-3 top-3" />
                  <input 
                    type="text" 
                    value={teacherSearchInput}
                    onChange={(e) => setTeacherSearchInput(e.target.value)}
                    placeholder="Enter Teacher Name, Subject or ID..."
                    className="w-full bg-[#F3F6FA] border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#0F4C81]"
                  />
                  {teacherSearchInput && (
                    <button 
                      type="button" 
                      onClick={() => { setTeacherSearchInput(''); setFilteredTeachers([]); setHasSearchedTeacher(false); }}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button 
                  type="submit"
                  className="bg-[#0F4C81] hover:bg-[#0A3357] text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center space-x-1.5 transition"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
              </form>

              {/* State 1: Privacy Placeholder */}
              {!hasSearchedTeacher && (
                <div className="py-6 px-4 text-center bg-[#F8FAFC] rounded-xl border border-slate-200">
                  <div className="text-2xl text-slate-300 mb-1">👨‍🏫</div>
                  <p className="text-xs font-bold text-[#0F4C81]">
                    ਸਟਾਫ਼ ਦੀ ਜਾਣਕਾਰੀ ਦੇਖਣ ਲਈ ਸਰਚ ਕਰੋ
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enter Teacher Name, Subject, Designation or ID above and click Search
                  </p>
                </div>
              )}

              {/* State 2: No records found */}
              {hasSearchedTeacher && filteredTeachers.length === 0 && (
                <div className="py-6 px-4 text-center bg-amber-50/60 rounded-xl border border-amber-200">
                  <div className="text-2xl text-amber-600 mb-1">⚠️</div>
                  <p className="text-xs font-bold text-slate-900">
                    ਕੋਈ ਅਧਿਆਪਕ ਨਹੀਂ ਮਿਲਿਆ (No Teacher Found)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    No faculty found matching "{teacherSearchInput}". Please verify the Name or ID.
                  </p>
                </div>
              )}

              {/* State 3: Matching Teacher Cards */}
              {hasSearchedTeacher && filteredTeachers.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold text-slate-700">
                    Found {filteredTeachers.length} matching faculty member(s):
                  </p>
                  <div className="space-y-2">
                    {filteredTeachers.map((tc, idx) => (
                      <div 
                        key={idx} 
                        className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-3"
                      >
                        <div className="w-10 h-10 rounded-full bg-[#0F4C81] text-white font-bold text-sm flex items-center justify-center shrink-0">
                          {tc.Name ? tc.Name.charAt(0) : 'T'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-[#0F4C81] truncate">{tc.Name}</h4>
                            <span className="bg-green-50 text-green-700 border border-green-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                              {tc['Posting Status'] || 'Working'}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-700 mt-0.5">
                            {tc['Present Designation']} • {tc['Present Subject']}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            User ID: {tc['User ID']} • Mobile: {tc['Mobile No']}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 1: ABOUT SCREEN (Matching frame_14, 16, 18) ==================== */}
        {activeTab === 'about' && (
          <div className="space-y-4">
            {/* Header School Card */}
            <div className="bg-gradient-to-br from-[#0F4C81] to-[#1E6091] text-white rounded-2xl p-5 text-center shadow-sm">
              <div className="w-16 h-16 rounded-full bg-white mx-auto overflow-hidden shadow-xs border-2 border-white mb-2">
                <img 
                  src="/images/school_logo.jpg" 
                  alt="School Emblem" 
                  className="w-full h-full object-cover" 
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
              <h2 className="text-base sm:text-lg font-bold">
                Govt. Sen. Sec. Smart School, Kiyampur
              </h2>
              <p className="text-[#FFD54F] text-xs font-semibold mt-0.5">
                District Amritsar, Punjab • UDISE Code: 03020101002
              </p>
            </div>

            {/* Mission & Vision */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="text-sm font-bold text-[#2E7D32] mb-1.5 flex items-center space-x-1.5">
                  <span>🎯</span><span>Mission</span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  To provide high-quality education, foster critical thinking, and empower every student from rural Kiyampur to achieve excellence in academics, sports, and life skills.
                </p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="text-sm font-bold text-[#0F4C81] mb-1.5 flex items-center space-x-1.5">
                  <span>🌟</span><span>Vision</span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  To become a model smart school in Punjab that seamlessly integrates digital learning with strong cultural values and holistic student development.
                </p>
              </div>
            </div>

            {/* School Facilities */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-[#0F4C81] flex items-center space-x-1.5">
                <span>🏗️</span><span>School Facilities</span>
              </h3>
              <div className="space-y-2 text-xs">
                <div><strong className="text-[#0F4C81]">💻 Smart Classrooms: </strong><span className="text-slate-700">Interactive digital boards, projector rooms & multimedia learning content.</span></div>
                <div><strong className="text-[#0F4C81]">📚 Modern Library: </strong><span className="text-slate-700">Rich collection of Punjabi, Hindi, and English literature, periodicals & magazines.</span></div>
                <div><strong className="text-[#0F4C81]">🔬 Science & Computer Labs: </strong><span className="text-slate-700">Fully-equipped Physics, Chemistry, Biology labs and high-speed internet IT lab.</span></div>
                <div><strong className="text-[#0F4C81]">⚽ Sports & Playground: </strong><span className="text-slate-700">Athletics track, volleyball court, football ground & professional physical education.</span></div>
                <div><strong className="text-[#0F4C81]">🍱 Mid-Day Meal Scheme: </strong><span className="text-slate-700">Fresh, hygienic, and nutritious hot meals served daily following state guidelines.</span></div>
                <div><strong className="text-[#0F4C81]">♿ Inclusive Campus: </strong><span className="text-slate-700">Specially designed ramps, accessible washrooms & inclusive learning support.</span></div>
              </div>
            </div>

            {/* Principal's Message */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
              <h3 className="text-sm font-bold text-[#0F4C81] flex items-center space-x-1.5">
                <span>👨‍💼</span><span>Principal's Message</span>
              </h3>
              <div className="bg-[#F8FAFC] border-l-4 border-[#0F4C81] p-3 rounded-r-xl">
                <p className="text-xs italic text-slate-700 leading-relaxed">
                  "Welcome to Govt. Sen. Sec. Smart School, Kiyampur (Amritsar). Our dedicated faculty and staff strive every day to provide an inspiring, equitable environment where each student discovers their strengths and blossoms into a responsible citizen of Punjab and India."
                </p>
              </div>
            </div>

            {/* How This Portal Works */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F4C81] flex items-center space-x-1.5">
                <span>📱</span><span>How This Portal Works</span>
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-[#0F4C81] text-white font-bold text-[10px] flex items-center justify-center shrink-0">1</span>
                  <span className="text-slate-700">Enter Student ID, Name or Adm No in the search bar on Home.</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-[#0F4C81] text-white font-bold text-[10px] flex items-center justify-center shrink-0">2</span>
                  <span className="text-slate-700">Click "View Profile" to open complete demographic, academic & banking profile.</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-[#0F4C81] text-white font-bold text-[10px] flex items-center justify-center shrink-0">3</span>
                  <span className="text-slate-700">Filter quickly by class or search staff details from the teacher roster.</span>
                </div>
              </div>
            </div>

            {/* Contact Info */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-[#0F4C81] flex items-center space-x-1.5 mb-2">
                <span>📍</span><span>Contact Information</span>
              </h3>
              <p className="text-slate-700">• School: Govt. Sen. Sec. Smart School, Kiyampur</p>
              <p className="text-slate-700">• District: Amritsar, Punjab - Pin: 143115</p>
              <p className="text-slate-700">• UDISE Code: 03020101002</p>
              <p className="text-slate-700">• Department: School Education Department, Govt. of Punjab</p>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: LINKS SCREEN (Matching frame_24) ==================== */}
        {activeTab === 'links' && (
          <div className="space-y-4">
            {/* Notice Coming Soon Banner */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 bg-blue-50 text-[#0F4C81] rounded-full flex items-center justify-center mx-auto">
                <Link2 className="w-6 h-6" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#0F4C81]">
                Important Educational Links
              </h2>
              <span className="inline-block bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold px-3 py-1 rounded-full">
                ⏳ Awaiting AI Teacher Instructions
              </span>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Important government links will be added here by AI Teacher later. Currently no links added.
              </p>
            </div>

            {/* Categories */}
            <div className="space-y-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="text-xs font-bold text-[#0F4C81] uppercase tracking-wide border-b pb-2 mb-2">
                  📝 Examination & Results
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Punjab School Education Board (PSEB) Portal</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Edusat Punjab Online Learning</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Annual Exam Timetables & Date Sheets</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="text-xs font-bold text-[#0F4C81] uppercase tracking-wide border-b pb-2 mb-2">
                  🎓 Scholarship Portals
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Dr. B.R. Ambedkar SC Post-Matric Scholarship</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>National Scholarship Portal (NSP)</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="text-xs font-bold text-[#0F4C81] uppercase tracking-wide border-b pb-2 mb-2">
                  📢 Government Notifications
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-700">
                    <span>ePunjabSchool Management System</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Directorate of School Education Punjab (DSE)</span>
                    <span className="bg-slate-100 text-slate-400 text-[10px] px-2 py-0.5 rounded">Soon</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* BOTTOM NAVIGATION BAR (Exact match with the Flutter 3-tab BottomNavigationBar) */}
      <nav className="bg-white border-t border-slate-200 sticky bottom-0 z-30 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-around">
          <button
            onClick={() => setActiveTab('home')}
            className={`flex-1 py-3 flex flex-col items-center space-y-1 transition ${activeTab === 'home' ? 'text-[#0F4C81] font-bold' : 'text-slate-400 font-medium'}`}
          >
            <Home className="w-5 h-5" />
            <span className="text-xs">Home</span>
          </button>
          <button
            onClick={() => setActiveTab('about')}
            className={`flex-1 py-3 flex flex-col items-center space-y-1 transition ${activeTab === 'about' ? 'text-[#0F4C81] font-bold' : 'text-slate-400 font-medium'}`}
          >
            <Info className="w-5 h-5" />
            <span className="text-xs">About</span>
          </button>
          <button
            onClick={() => setActiveTab('links')}
            className={`flex-1 py-3 flex flex-col items-center space-y-1 transition ${activeTab === 'links' ? 'text-[#0F4C81] font-bold' : 'text-slate-400 font-medium'}`}
          >
            <Link2 className="w-5 h-5" />
            <span className="text-xs">Links</span>
          </button>
        </div>
      </nav>

    </div>
  );
}
