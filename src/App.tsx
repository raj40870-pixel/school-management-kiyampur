import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Building,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Landmark,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Microscope,
  Monitor,
  School,
  Search,
  Shield,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth, getFirebaseProjectId } from './firebase';
import {
  CLASS_LABELS,
  EMPTY_SCHOOL_STATS,
  SCHOOL_INFO,
} from './data/schoolDefaults';
import {
  activatePrincipalWithPassword,
  checkPrincipalInitialized,
  checkRosterInitialized,
  fetchMyAccessRequest,
  fetchNotices,
  fetchPublicFaculty,
  fetchSchoolMeta,
  fetchStudents,
  resolveOrCreateUserAccount,
  signInWithUmsCredentials,
  submitAccessRequest,
} from './services/schoolService';
import {
  AccessRequest,
  PublicFacultyMember,
  SchoolMetaStats,
  SchoolNotice,
  StudentRecord,
  UserAccount,
} from './types/school';
import { PrincipalDashboard } from './components/PrincipalDashboard';
import { TeacherWorkstation } from './components/TeacherWorkstation';
import { StudentPortal } from './components/StudentPortal';

type ActiveTab =
  | 'home'
  | 'login'
  | 'principal'
  | 'teacher'
  | 'student-dashboard'
  | 'about'
  | 'staff'
  | 'notices'
  | 'facilities'
  | 'contact';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('login');
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [myAccessRequest, setMyAccessRequest] = useState<AccessRequest | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Unified UMS ID + Password Login State
  const [showPrincipalSetup, setShowPrincipalSetup] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // One-Time Principal Activation State (No Google Login Needed)
  const [setupPrincipalId, setSetupPrincipalId] = useState('PRINCIPAL');
  const [setupPrincipalName, setSetupPrincipalName] = useState('Principal, GSSSS Kiyampur');
  const [setupPrincipalPwd, setSetupPrincipalPwd] = useState('');
  const [setupPrincipalConfirm, setSetupPrincipalConfirm] = useState('');

  // Public School State (live Firestore only — zero hardcoded dummy data)
  const [stats, setStats] = useState<SchoolMetaStats>(EMPTY_SCHOOL_STATS);
  const [notices, setNotices] = useState<SchoolNotice[]>([]);
  const [publicFaculty, setPublicFaculty] = useState<PublicFacultyMember[]>([]);
  const [facultySearchQuery, setFacultySearchQuery] = useState('');
  const [rosterInitialized, setRosterInitialized] = useState<boolean | null>(null);
  const [principalInitialized, setPrincipalInitialized] = useState<boolean | null>(null);

  // Staff / Principal Loaded Roster
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [previewStudent, setPreviewStudent] = useState<StudentRecord | null>(null);

  // Pending User School ID Verification Form
  const [claimRole, setClaimRole] = useState<'student' | 'teacher'>('student');
  const [claimSchoolId, setClaimSchoolId] = useState('');
  const [claimHint, setClaimHint] = useState('');
  const [claimMessage, setClaimMessage] = useState('');
  const [claimError, setClaimError] = useState('');

  const loadPublicData = useCallback(async () => {
    try {
      const [metaData, noticeData, facultyData, rosterReady, principalReady] = await Promise.all([
        fetchSchoolMeta(),
        fetchNotices(),
        fetchPublicFaculty(),
        checkRosterInitialized(),
        checkPrincipalInitialized(),
      ]);
      setStats(metaData);
      setNotices(noticeData);
      setPublicFaculty(facultyData);
      setRosterInitialized(rosterReady);
      setPrincipalInitialized(principalReady);
    } catch {
      // Fallbacks remain active
    }
  }, []);

  const loadAuthenticatedRoster = useCallback(async (user: UserAccount) => {
    if (user.role === 'principal' || user.role === 'teacher') {
      try {
        const list = await fetchStudents('All');
        setStudents(list);
      } catch {
        // Keep current state
      }
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await loadPublicData();
    if (currentUser) {
      await loadAuthenticatedRoster(currentUser);
    }
  }, [loadPublicData, loadAuthenticatedRoster, currentUser]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setMyAccessRequest(null);
        setStudents([]);
        setPreviewStudent(null);
        setAuthReady(true);
        return;
      }

      try {
        const account = await resolveOrCreateUserAccount(fbUser);
        setCurrentUser(account);

        if (account.role === 'pending') {
          const req = await fetchMyAccessRequest(account.uid);
          setMyAccessRequest(req);
          setActiveTab('login');
        } else if (account.role === 'principal') {
          await loadAuthenticatedRoster(account);
          setActiveTab((prev) => (prev === 'login' || prev === 'home' ? 'principal' : prev));
        } else if (account.role === 'teacher') {
          await loadAuthenticatedRoster(account);
          setActiveTab((prev) => (prev === 'login' || prev === 'home' ? 'teacher' : prev));
        } else if (account.role === 'student') {
          setActiveTab((prev) =>
            prev === 'login' || prev === 'home' ? 'student-dashboard' : prev
          );
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to verify your school account.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [loadAuthenticatedRoster]);

  const handleUmsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithUmsCredentials(loginIdentifier, loginPassword);
      setLoginPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please verify your School ID and Password.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleActivatePrincipal = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (setupPrincipalPwd.trim().length < 6) {
      setAuthError('Principal password must be at least 6 characters.');
      return;
    }
    if (setupPrincipalPwd.trim() !== setupPrincipalConfirm.trim()) {
      setAuthError('Passwords do not match. Please re-enter the same password.');
      return;
    }
    setAuthBusy(true);
    try {
      await activatePrincipalWithPassword({
        principalId: setupPrincipalId,
        displayName: setupPrincipalName,
        password: setupPrincipalPwd,
      });
      setSetupPrincipalPwd('');
      setSetupPrincipalConfirm('');
      setShowPrincipalSetup(false);
      setPrincipalInitialized(true);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not activate Principal ID. Please check your Firebase settings.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setLoginPassword('');
    setAuthError('');
    setActiveTab('login');
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setClaimError('');
    setClaimMessage('');
    setAuthBusy(true);
    try {
      await submitAccessRequest(currentUser, claimRole, claimSchoolId, claimHint);
      const updated = await fetchMyAccessRequest(currentUser.uid);
      setMyAccessRequest(updated);
      setClaimMessage('Verification request sent to the Principal Office for approval.');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setAuthBusy(false);
    }
  };

  const filteredFaculty = useMemo(() => {
    const q = facultySearchQuery.toLowerCase().trim();
    if (!q) return publicFaculty;
    return publicFaculty.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q)
    );
  }, [publicFaculty, facultySearchQuery]);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    ...(currentUser?.role === 'principal'
      ? [
          { id: 'principal' as ActiveTab, label: 'Principal Admin' },
          { id: 'teacher' as ActiveTab, label: 'Teacher Marks' },
        ]
      : []),
    ...(currentUser?.role === 'teacher'
      ? [{ id: 'teacher' as ActiveTab, label: 'Teacher Portal' }]
      : []),
    ...(currentUser?.role === 'student' || previewStudent
      ? [{ id: 'student-dashboard' as ActiveTab, label: 'Student Portal' }]
      : []),
    { id: 'notices', label: 'Notices' },
    { id: 'staff', label: 'Faculty' },
    { id: 'facilities', label: 'Facilities' },
    { id: 'about', label: 'About School' },
    { id: 'contact', label: 'Contact' },
  ];

  const showFullNav = Boolean(currentUser) || activeTab !== 'login';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col selection:bg-[#0B467E] selection:text-white">
      {/* Top Punjab Govt Stripe */}
      <div className="no-print bg-[#082449] text-white text-xs py-2 px-4 border-b border-blue-900/40">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933] inline-block" />
            <span className="text-amber-300 font-bold">Punjab Government</span>
            <span className="text-slate-400">|</span>
            <span>Department of School Education, Punjab</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-blue-100">
            <span>
              UDISE Code:{' '}
              <span className="bg-amber-400/20 text-amber-200 font-mono font-bold px-2 py-0.5 rounded">
                {SCHOOL_INFO.udiseCode}
              </span>
            </span>
            <span className="hidden sm:inline text-slate-300">
              {SCHOOL_INFO.block} Block • {SCHOOL_INFO.district}, {SCHOOL_INFO.state} - {SCHOOL_INFO.pinCode}
            </span>
            <a
              href="https://www.epunjabschool.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1 text-blue-200 hover:text-white transition"
            >
              <span>ePunjabSchool</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.pseb.ac.in/"
              target="_blank"
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1 text-blue-200 hover:text-white transition"
            >
              <span>PSEB Mohali</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab(currentUser ? 'home' : 'login')}
            className="flex items-center gap-3.5 text-left"
          >
            <img
              src={SCHOOL_INFO.logoUrl}
              alt="GSSSS Kiyampur Crest"
              className="w-12 h-12 rounded-full object-cover border-2 border-[#0B467E] shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] sm:text-[11px] font-extrabold tracking-wider text-orange-600 uppercase">
                  Government Senior Secondary Smart School Kiyampur
                </span>
                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                  ESTABLISHED {SCHOOL_INFO.established}
                </span>
              </div>
              <h1 className="text-base sm:text-xl font-black text-[#0B467E] leading-tight mt-0.5">
                Govt. Senior Secondary Smart School Kiyampur
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                District {SCHOOL_INFO.district}, {SCHOOL_INFO.state} • Punjab School Education Board • Classes 6 to 12
              </p>
            </div>
          </button>

          {showFullNav && (
            <>
              {/* Desktop Nav */}
              <nav className="hidden xl:flex items-center gap-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
                      activeTab === item.id
                        ? 'bg-[#0B467E] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              {/* Auth CTA */}
              <div className="flex items-center gap-2">
                {currentUser ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTab(
                          currentUser.role === 'principal'
                            ? 'principal'
                            : currentUser.role === 'teacher'
                              ? 'teacher'
                              : currentUser.role === 'student'
                                ? 'student-dashboard'
                                : 'login'
                        )
                      }
                      className="hidden sm:inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-[#0B467E] px-3 py-1.5 rounded-xl text-xs font-bold"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{currentUser.role.toUpperCase()}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('login')}
                    className="inline-flex items-center gap-1.5 bg-[#0B467E] hover:bg-[#083561] text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>UMS Login</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Mobile Nav */}
        {showFullNav && (
          <div className="xl:hidden flex overflow-x-auto py-2 px-3 gap-1.5 bg-slate-50 border-t border-slate-200 text-xs font-semibold">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
                  activeTab === item.id
                    ? 'bg-[#0B467E] text-white'
                    : 'text-slate-700 bg-white border border-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        {/* VIEW: HOME */}
        {activeTab === 'home' && (
          <div className="space-y-8">
            <section className="rounded-3xl bg-gradient-to-br from-[#0A2540] via-[#0F4C81] to-[#1E6FB8] text-white p-8 md:p-12 shadow-lg grid lg:grid-cols-5 gap-8 items-center">
              <div className="lg:col-span-3 space-y-5">
                <span className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-amber-200">
                  <School className="w-4 h-4" />
                  Established {SCHOOL_INFO.established} • Classes 6th to 12th
                </span>
                <h2 className="text-3xl sm:text-4xl font-black leading-tight">
                  Govt. Senior Secondary Smart School, Kiyampur
                </h2>
                <p className="text-sm text-blue-100 leading-relaxed max-w-2xl">
                  Official Academic Website & Unified School Management Portal (UMS) for Students, Teachers, and Principal — Amritsar District, Punjab. View official marksheets, live circulars, and smart school resources.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('login')}
                    className="inline-flex items-center gap-2 bg-[#FFD54F] hover:bg-amber-300 text-[#0A2540] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-sm transition"
                  >
                    <span>Student & Teacher UMS Login</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notices')}
                    className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl transition"
                  >
                    <Bell className="w-4 h-4" />
                    <span>View School Notices</span>
                  </button>
                </div>
              </div>

              {/* Live Stats Summary */}
              <div className="lg:col-span-2 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div className="text-[11px] text-blue-200 font-bold uppercase">Students</div>
                  <div className="text-3xl font-black mt-1">{stats.totalStudents}</div>
                  <div className="text-[11px] text-blue-100 mt-0.5">Classes 6th–12th</div>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div className="text-[11px] text-blue-200 font-bold uppercase">Faculty</div>
                  <div className="text-3xl font-black mt-1">{stats.totalTeachers}</div>
                  <div className="text-[11px] text-blue-100 mt-0.5">Verified Staff</div>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div className="text-[11px] text-blue-200 font-bold uppercase">NSQF Wing</div>
                  <div className="text-xl font-black mt-1">4 Trades</div>
                  <div className="text-[11px] text-blue-100 mt-0.5">Skill Education</div>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div className="text-[11px] text-blue-200 font-bold uppercase">Board</div>
                  <div className="text-xl font-black mt-1">PSEB</div>
                  <div className="text-[11px] text-blue-100 mt-0.5">Smart School</div>
                </div>
              </div>
            </section>

            {/* Notices + Principal Message */}
            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#0F4C81]" />
                    <span>ਸਕੂਲ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਅਤੇ ਸਰਕੂਲਰ (Notices)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notices')}
                    className="text-xs text-[#0F4C81] font-bold hover:underline"
                  >
                    View All
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {notices.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No official circulars or notices have been published by the school office yet.
                    </div>
                  ) : (
                    notices.slice(0, 3).map((n) => (
                      <div key={n.noticeId} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold bg-blue-100 text-[#0F4C81] px-2 py-0.5 rounded">
                            {n.badge}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">{n.dateLabel}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-800">{n.title}</h4>
                        <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 mb-3">
                    ਪ੍ਰਿੰਸੀਪਲ ਦਾ ਸੰਦੇਸ਼ (Principal's Desk)
                  </h3>
                  <blockquote className="text-xs text-slate-600 italic leading-relaxed border-l-2 border-[#0F4C81] pl-3 py-1">
                    “ਕਿਆਮਪੁਰ ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਸਾਡਾ ਉਦੇਸ਼ ਹਰ ਵਿਦਿਆਰਥੀ ਨੂੰ ਗੁਣਵੱਤਾ ਵਾਲੀ ਸਿੱਖਿਆ, ਡਿਜ਼ੀਟਲ ਸਹੂਲਤਾਂ ਅਤੇ ਸਰਵਪੱਖੀ ਵਿਕਾਸ ਦੇ ਮੌਕੇ ਦੇਣਾ ਹੈ।”
                  </blockquote>
                </div>
                <div className="pt-3 border-t border-slate-100 text-xs">
                  <div className="font-bold text-[#0F4C81]">Principal / Head of School</div>
                  <div className="text-slate-500">{SCHOOL_INFO.punjabiName}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: LOGIN / UMS PORTAL ACCESS */}
        {activeTab === 'login' && (
          <div className="py-4 sm:py-8">
            <div className="max-w-5xl mx-auto grid lg:grid-cols-2 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl">
              <section className="bg-gradient-to-br from-[#0A3D72] via-[#0B467E] to-[#0D5396] p-8 sm:p-12 text-white flex flex-col justify-between gap-12">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-amber-200">
                    <Shield className="h-4 w-4 text-amber-300" />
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
                  <img
                    src={SCHOOL_INFO.logoUrl}
                    alt="School crest"
                    className="h-14 w-14 rounded-full border-2 border-white/70 bg-white object-cover"
                  />
                  <div>
                    <p className="font-bold">{SCHOOL_INFO.shortName}</p>
                    <p className="text-xs text-blue-100">
                      Amritsar, Punjab • Classes 6–12
                    </p>
                  </div>
                </div>
              </section>

              <section className="p-8 sm:p-12 flex flex-col justify-center bg-white">
                {!authReady ? (
                  <div className="text-center text-sm text-slate-500 py-8">
                    Checking Firebase session...
                  </div>
                ) : !currentUser ? (
                  <div className="space-y-5">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-widest text-amber-600">
                        Welcome
                      </span>
                      <h3 className="mt-1 text-2xl sm:text-[28px] font-black text-[#0B467E]">
                        Sign in to your portal
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Students and staff use the same sign-in form.
                      </p>
                    </div>

                    {rosterInitialized === false && !showPrincipalSetup && (
                      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2.5">
                        <div className="font-extrabold text-amber-900">
                          Firebase Roster Not Activated Yet (0 Accounts Imported)
                        </div>
                        <p className="leading-relaxed text-amber-900">
                          Teacher &amp; Student IDs from the PDF will only work after the{' '}
                          <strong>1-time Principal PDF upload</strong> saves all 20 Teachers &amp; 293 Students into Firebase.
                        </p>
                        {principalInitialized === false ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAuthError('');
                              setShowPrincipalSetup(true);
                            }}
                            disabled={authBusy}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-3 text-xs shadow-xs transition disabled:opacity-60"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>
                              1-Time Setup: Create Principal ID &amp; Password to Upload PDF
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAuthError('');
                              document.getElementById('ums-identifier')?.focus();
                            }}
                            disabled={authBusy}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-3 text-xs shadow-xs transition disabled:opacity-60"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>
                              Sign in with Principal ID &amp; Password to Upload PDF
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {authError === 'EMAIL_PASSWORD_DISABLED' ? (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
                        <div className="font-extrabold text-amber-900">
                          1-Time Firebase Setup Required: Enable Email/Password Sign-In
                        </div>
                        <p className="leading-relaxed">
                          Firebase Authentication needs the <strong>Email/Password</strong> provider turned ON (100% free, no credit card). Open{' '}
                          <a
                            href={`https://console.firebase.google.com/project/${getFirebaseProjectId()}/authentication/providers`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold underline text-[#0B467E]"
                          >
                            Firebase Console → Authentication → Sign-in method
                          </a>{' '}
                          and enable <strong>Email/Password</strong>, then try signing in again.
                        </p>
                      </div>
                    ) : authError ? (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-semibold">
                        {authError}
                      </div>
                    ) : null}

                    {showPrincipalSetup && principalInitialized !== true ? (
                      <form onSubmit={handleActivatePrincipal} className="space-y-3.5 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-[#0B467E] uppercase tracking-wide">
                              1-Time Principal Activation
                            </div>
                            <p className="text-[11px] text-slate-600">
                              Set a Principal ID &amp; Password once (no Google popup required), then upload your PDF.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAuthError('');
                              setShowPrincipalSetup(false);
                            }}
                            className="text-[11px] font-bold text-[#0B467E] hover:underline shrink-0"
                          >
                            Back to Login
                          </button>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Principal Login ID
                            </label>
                            <input
                              type="text"
                              required
                              value={setupPrincipalId}
                              onChange={(e) => setSetupPrincipalId(e.target.value)}
                              placeholder="PRINCIPAL"
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Principal Name
                            </label>
                            <input
                              type="text"
                              required
                              value={setupPrincipalName}
                              onChange={(e) => setSetupPrincipalName(e.target.value)}
                              placeholder="Principal Name"
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Create Password (min 6 chars)
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={setupPrincipalPwd}
                              onChange={(e) => setSetupPrincipalPwd(e.target.value)}
                              placeholder="Enter password"
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Confirm Password
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={setupPrincipalConfirm}
                              onChange={(e) => setSetupPrincipalConfirm(e.target.value)}
                              placeholder="Re-enter password"
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={authBusy}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0B467E] hover:bg-[#083561] text-white font-bold py-3 px-4 text-xs shadow-sm transition disabled:opacity-60"
                        >
                          <Shield className="w-4 h-4" />
                          <span>{authBusy ? 'Activating Principal...' : 'Activate Principal Account & Open Dashboard'}</span>
                        </button>
                      </form>
                    ) : (
                      <>
                        <form onSubmit={handleUmsLogin} className="space-y-4">
                          <div>
                            <label
                              htmlFor="ums-identifier"
                              className="block text-xs font-bold text-slate-700 mb-1.5"
                            >
                              School ID / Registration No / Mobile No
                            </label>
                            <input
                              id="ums-identifier"
                              type="text"
                              required
                              autoComplete="username"
                              value={loginIdentifier}
                              onChange={(e) => setLoginIdentifier(e.target.value)}
                              placeholder="Enter Student ID, Teacher ID, Mobile No, or Principal ID"
                              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B467E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B467E]/20"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="ums-password"
                              className="block text-xs font-bold text-slate-700 mb-1.5"
                            >
                              Password
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                              <input
                                id="ums-password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                autoComplete="current-password"
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="Enter your password"
                                className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-11 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B467E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B467E]/20"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 p-0.5"
                              >
                                {showPassword ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={authBusy}
                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0B467E] hover:bg-[#083561] text-white font-bold py-3.5 px-4 text-sm shadow-sm transition disabled:opacity-60"
                          >
                            <span>{authBusy ? 'Verifying credentials...' : 'Continue to portal'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </form>

                        <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-900 leading-relaxed">
                          <strong>Unified School Login:</strong> Students, Teachers, and Principal can all sign in directly here using their School ID (or Mobile No) and password.
                        </div>

                        {principalInitialized === false && (
                          <div className="text-center text-[11px] text-slate-500">
                            First-time Principal setup?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setAuthError('');
                                setShowPrincipalSetup(true);
                              }}
                              disabled={authBusy}
                              className="font-bold text-[#0B467E] hover:underline disabled:opacity-60"
                            >
                              Create Principal ID &amp; Password
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
              ) : currentUser.role === 'pending' ? (
                <div className="space-y-5">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-amber-600">
                      Verification Needed
                    </span>
                    <h3 className="mt-1 text-xl font-black text-[#0F4C81]">
                      Link Your School ID
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Signed in as <strong>{currentUser.email}</strong>. Submit your Student ID or Teacher User ID for Principal approval.
                    </p>
                  </div>

                  {myAccessRequest && myAccessRequest.status === 'pending' ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-amber-700" />
                        Verification Request Pending
                      </div>
                      <p>
                        Role: <strong>{myAccessRequest.requestedRole.toUpperCase()}</strong> • ID:{' '}
                        <span className="font-mono">{myAccessRequest.schoolId}</span>
                      </p>
                      <p className="text-amber-700">
                        Once the Principal approves your request, refresh this page to open your dashboard.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleClaimSubmit} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        {(['student', 'teacher'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setClaimRole(r)}
                            className={`py-2 rounded-xl text-xs font-bold border transition ${
                              claimRole === r
                                ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            I am a {r === 'student' ? 'Student' : 'Teacher / Staff'}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        value={claimSchoolId}
                        onChange={(e) => setClaimSchoolId(e.target.value)}
                        placeholder={
                          claimRole === 'student'
                            ? 'Enter Student ID (e.g. 12157106)'
                            : 'Enter Teacher User ID (e.g. 107220749)'
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono"
                      />
                      <input
                        type="text"
                        required
                        value={claimHint}
                        onChange={(e) => setClaimHint(e.target.value)}
                        placeholder={
                          claimRole === 'student'
                            ? 'DOB or Father Name for verification'
                            : 'Registered Mobile Number'
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs"
                      />
                      {claimMessage && (
                        <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          {claimMessage}
                        </div>
                      )}
                      {claimError && (
                        <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                          {claimError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-2.5 rounded-xl text-xs transition"
                      >
                        Submit for Principal Verification
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="space-y-4 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-xl font-black text-[#0F4C81]">
                    Welcome, {currentUser.displayName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Active Role: <strong className="uppercase">{currentUser.role}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveTab(
                        currentUser.role === 'principal'
                          ? 'principal'
                          : currentUser.role === 'teacher'
                            ? 'teacher'
                            : 'student-dashboard'
                      )
                    }
                    className="inline-flex items-center gap-2 bg-[#0B467E] text-white font-bold px-5 py-2.5 rounded-xl text-xs"
                  >
                    <span>Open My Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
              </section>
            </div>
          </div>
        )}

        {/* VIEW: PRINCIPAL DASHBOARD */}
        {activeTab === 'principal' && currentUser?.role === 'principal' && (
          <PrincipalDashboard
            currentUser={currentUser}
            students={students}
            notices={notices}
            onRefreshData={refreshAllData}
            onPreviewStudent={(stu) => {
              setPreviewStudent(stu);
              setActiveTab('student-dashboard');
            }}
          />
        )}

        {/* VIEW: TEACHER WORKSTATION */}
        {activeTab === 'teacher' &&
          (currentUser?.role === 'teacher' || currentUser?.role === 'principal') && (
            <TeacherWorkstation currentUser={currentUser} students={students} />
          )}

        {/* VIEW: STUDENT PORTAL */}
        {activeTab === 'student-dashboard' &&
          (currentUser?.role === 'student' ||
            (currentUser?.role === 'principal' && previewStudent)) && (
            <div className="space-y-4">
              {previewStudent && currentUser.role === 'principal' && (
                <div className="no-print flex items-center justify-between bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-900">
                  <span>
                    <strong>Principal Preview Mode:</strong> Viewing portal as{' '}
                    {previewStudent.name} ({previewStudent.studentId})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewStudent(null);
                      setActiveTab('principal');
                    }}
                    className="font-bold text-[#0F4C81] hover:underline"
                  >
                    Exit Preview
                  </button>
                </div>
              )}
              <StudentPortal currentUser={currentUser} previewStudent={previewStudent} />
            </div>
          )}

        {/* VIEW: ABOUT SCHOOL */}
        {activeTab === 'about' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-10 shadow-xs space-y-8">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                ਸਾਡੇ ਸਕੂਲ ਬਾਰੇ
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-[#0F4C81] mt-1">
                {SCHOOL_INFO.punjabiName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                UDISE Code: {SCHOOL_INFO.udiseCode} • Block: {SCHOOL_INFO.block} • District: {SCHOOL_INFO.district}, {SCHOOL_INFO.state} - {SCHOOL_INFO.pinCode}
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <p>
                  <strong>1954</strong> ਵਿੱਚ ਸਥਾਪਿਤ ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ ਕਿਆਮਪੁਰ ਸੱਤ ਦਹਾਕਿਆਂ ਤੋਂ ਅੰਮ੍ਰਿਤਸਰ ਜ਼ਿਲ੍ਹੇ ਦੇ ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਸਿੱਖਿਆ ਦੇ ਰਿਹਾ ਹੈ। ਪੰਜਾਬ ਸਕੂਲ ਸਿੱਖਿਆ ਵਿਭਾਗ ਅਧੀਨ ਇਹ ਸਕੂਲ <strong>ਛੇਵੀਂ ਤੋਂ ਬਾਰ੍ਹਵੀਂ ਜਮਾਤ</strong> ਤੱਕ ਸਿੱਖਿਆ ਪ੍ਰਦਾਨ ਕਰਦਾ ਹੈ।
                </p>
                <p>
                  ਸਮਾਰਟ ਸਕੂਲ ਯੋਜਨਾ ਤਹਿਤ ਕਲਾਸਰੂਮਾਂ ਵਿੱਚ ਡਿਜ਼ੀਟਲ ਸਿੱਖਿਆ, NSQF ਕਿੱਤਾਮੁਖੀ ਕੋਰਸ ਅਤੇ ਕੰਪਿਊਟਰ-ਆਧਾਰਿਤ ਸਿੱਖਣ ਦੀਆਂ ਸਹੂਲਤਾਂ ਨੂੰ ਉਤਸ਼ਾਹਿਤ ਕੀਤਾ ਜਾਂਦਾ ਹੈ।
                </p>
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-200 space-y-2">
                  <h4 className="font-bold text-xs text-[#0F4C81]">ਸਕੂਲ ਦੀਆਂ ਮੁੱਖ ਜਾਣਕਾਰੀਆਂ:</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                    <li>ਛੇਵੀਂ ਤੋਂ ਬਾਰ੍ਹਵੀਂ ਜਮਾਤ ਤੱਕ {stats.totalStudents} ਵਿਦਿਆਰਥੀ</li>
                    <li>{stats.totalTeachers} ਅਧਿਆਪਕ ਅਤੇ ਸਟਾਫ਼ ਮੈਂਬਰ</li>
                    <li>NSQF Vocational Trades: Horticulture, Healthcare, Travel & Tourism, Mechanical</li>
                    <li>ਪੰਜਾਬੀ ਸਾਹਿਤ ਅਤੇ ਪਾਠ ਪੁਸਤਕਾਂ ਲਈ ਸਕੂਲ ਲਾਇਬ੍ਰੇਰੀ</li>
                  </ul>
                </div>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4 text-center">
                <div className="w-28 h-28 rounded-full bg-white mx-auto overflow-hidden shadow-md border-4 border-[#FFD54F]/50 p-1">
                  <img
                    src={SCHOOL_INFO.logoUrl}
                    alt="School Emblem"
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">
                    {SCHOOL_INFO.shortName}
                  </h3>
                  <p className="text-xs text-amber-600 font-bold">
                    UDISE: {SCHOOL_INFO.udiseCode}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{SCHOOL_INFO.board}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: FACULTY DIRECTORY (PRIVACY PROTECTED) */}
        {activeTab === 'staff' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="text-center max-w-xl mx-auto space-y-1">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Faculty Directory
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">Search for a Teacher</h2>
              <p className="text-xs text-slate-500">
                Search by name, subject, or designation. Personal phone numbers are protected.
              </p>
            </div>
            <div className="max-w-md mx-auto">
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={facultySearchQuery}
                  onChange={(e) => setFacultySearchQuery(e.target.value)}
                  placeholder="Enter a teacher name or subject..."
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-2 text-xs text-slate-400">
                <span>Try:</span>
                {['English', 'Science', 'Mathematics', 'Computer', 'Horticulture'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setFacultySearchQuery(q)}
                    className="text-[#0F4C81] font-semibold hover:underline"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 text-center">
              Showing official staff records synced from school roster. Specific Class In-Charge &amp; teaching class allocations are verified internally by the Principal Office.
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {filteredFaculty.length === 0 ? (
                <div className="col-span-full text-center text-xs text-slate-500 py-6">
                  {facultySearchQuery.trim()
                    ? `No faculty matched "${facultySearchQuery}".`
                    : 'No faculty records synced in Firestore yet.'}
                </div>
              ) : (
                filteredFaculty.map((t) => (
                  <div
                    key={t.teacherId}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold bg-blue-100 text-[#0F4C81] px-2 py-0.5 rounded">
                        {t.designation}
                      </span>
                      <span className="text-[10px] text-emerald-700 font-bold">
                        {t.postingStatus}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900">{t.name}</h4>
                    <p className="text-xs text-slate-600">{t.subject || 'School Staff'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* VIEW: FACILITIES */}
        {activeTab === 'facilities' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Smart School Infrastructure
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81] mt-1">
                Facilities & NSQF Skill Labs
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Resources available for students of Classes 6th to 12th at {SCHOOL_INFO.shortName}.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-5">
              {[
                {
                  title: 'Computer & ICT Lab',
                  desc: 'Dedicated computer science lab for digital literacy, coding basics, and ICT education.',
                  icon: Monitor,
                  badge: 'Computer Science',
                },
                {
                  title: 'Science Laboratory',
                  desc: 'Practical learning support in Physics, Chemistry, and Biology with SLA assistance.',
                  icon: Microscope,
                  badge: 'Practical Learning',
                },
                {
                  title: 'NSQF Vocational Labs',
                  desc: 'Job-oriented training in Horticulture, Healthcare, Travel & Tourism, and Mechanical Servicing.',
                  icon: GraduationCap,
                  badge: 'NSQF Skill Wing',
                },
                {
                  title: 'School Library',
                  desc: 'Textbooks, competitive exam guides, and Punjabi literature maintained by School Librarian.',
                  icon: BookOpen,
                  badge: 'Reading Room',
                },
                {
                  title: 'Sports & Playground',
                  desc: 'Physical education, athletics, and district-level school sports training.',
                  icon: Trophy,
                  badge: 'Sports',
                },
                {
                  title: 'Midday Meal & Wellness',
                  desc: 'Nutritious midday meals and clean drinking water under government school welfare schemes.',
                  icon: Building,
                  badge: 'Student Welfare',
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F4C81] flex items-center justify-center">
                      <f.icon className="w-6 h-6" />
                    </div>
                    <span className="bg-[#0F4C81] text-white text-[10px] font-bold px-2.5 py-1 rounded-lg">
                      {f.badge}
                    </span>
                  </div>
                  <h4 className="font-bold text-base text-slate-800">{f.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW: NOTICES */}
        {activeTab === 'notices' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                School Notice Board
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">Notices & Circulars</h2>
              <p className="text-xs text-slate-500">
                Official updates published by the Principal Office & Faculty ({SCHOOL_INFO.board})
              </p>
            </div>
            {notices.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                No official notices or circulars have been published by the school office yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notices.map((n) => (
                  <div
                    key={n.noticeId}
                    className="border border-slate-200 rounded-2xl p-5 bg-slate-50/70 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="bg-blue-100 text-[#0F4C81] font-bold px-2.5 py-0.5 rounded-lg">
                        {n.badge}
                      </span>
                      <span className="text-slate-400 font-mono text-[11px]">{n.dateLabel}</span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-800">{n.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW: CONTACT */}
        {activeTab === 'contact' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
            <div className="border-b pb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">
                Contact Information
              </span>
              <h2 className="text-2xl font-black text-[#0F4C81]">Contact {SCHOOL_INFO.shortName}</h2>
              <p className="text-xs text-slate-500">Reach the school office during working hours.</p>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">School Address:</strong>
                    <span className="text-slate-600">
                      Village and Post Office Kiyampur, Ajnala Block, Amritsar District, Punjab - 143102.
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Landmark className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">UDISE Code & Affiliation:</strong>
                    <span className="text-slate-600">
                      UDISE: {SCHOOL_INFO.udiseCode} • {SCHOOL_INFO.board}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">Office Hours:</strong>
                    <span className="text-slate-600">
                      Monday to Saturday (School Working Hours)
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-slate-900">Portal Support:</strong>
                    <span className="text-slate-600">
                      Contact the School Clerk / Computer Faculty for ID linking.
                    </span>
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center space-y-2">
                <Users className="w-10 h-10 text-[#0F4C81]" />
                <h4 className="font-bold text-sm text-slate-800">Ajnala Education Block</h4>
                <p className="text-xs text-slate-500">
                  {SCHOOL_INFO.name} • Classes {Object.keys(CLASS_LABELS).filter((k) => k !== 'All').join(', ')}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="no-print bg-[#082449] text-slate-300 text-xs py-6 px-4 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4 text-center sm:text-left">
          <div>
            <div className="text-white font-extrabold text-xs tracking-wide">
              {SCHOOL_INFO.name} ({SCHOOL_INFO.district})
            </div>
            <div className="text-slate-400 text-[11px] mt-0.5">
              UDISE: {SCHOOL_INFO.udiseCode} • Department of School Education, Government of Punjab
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
