import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { clampStr, FIELD_LIMITS, sanitizeId, StudentRecord } from '../types/school';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedPdfTeacher {
  teacherId: string;
  sno: number;
  name: string;
  designation: string;
  subject: string;
  mobile: string;
  postingStatus: string;
  password: string;
}

export interface ParsedPdfStudent extends StudentRecord {
  password: string;
}

export interface ParsedCredentialsPdfResult {
  teachers: ParsedPdfTeacher[];
  students: ParsedPdfStudent[];
  totalStudentRows: number;
  skippedDuplicateStudents: number;
}

interface PdfToken {
  str: string;
  x: number;
  y: number;
  w: number;
  cx: number;
}

function joinTokens(tokens: PdfToken[], isDate = false): string {
  if (tokens.length === 0) return '';
  const sorted = [...tokens].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3) return b.y - a.y;
    return a.x - b.x;
  });
  const text = sorted.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
  if (isDate) {
    return text.replace(/([A-Za-z]{3}-20\d)\s+(\d)/g, '$1$2').replace(/\s+/g, '');
  }
  return text;
}

function splitClassAndSection(raw: string): { className: string; section: string } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  const match = cleaned.match(/^(\d+(?:st|nd|rd|th))\s*\(([A-Za-z0-9]+)\)/i);
  if (match) {
    return {
      className: match[1].toLowerCase(),
      section: match[2].toUpperCase(),
    };
  }
  const simpleMatch = cleaned.match(/^(\d+(?:st|nd|rd|th))/i);
  return {
    className: simpleMatch ? simpleMatch[1].toLowerCase() : cleaned || '6th',
    section: 'A',
  };
}

function assignRowsByAnchors(tokens: PdfToken[], anchors: PdfToken[]): PdfToken[][] {
  const rows: PdfToken[][] = anchors.map(() => []);
  for (const tok of tokens) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < anchors.length; i++) {
      const dist = Math.abs(tok.y - anchors[i].y);
      if (dist <= 15 && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) {
      rows[bestIdx].push(tok);
    }
  }
  return rows;
}

function buildMonotonicDividers(centers: number[]): number[] {
  const clean: number[] = [];
  for (let i = 0; i < centers.length; i++) {
    const prev = i === 0 ? 0 : clean[i - 1];
    clean.push(Math.max(centers[i], prev + 22));
  }
  const dividers: number[] = [];
  for (let i = 0; i < clean.length - 1; i++) {
    dividers.push((clean[i] + clean[i + 1]) / 2);
  }
  return dividers;
}

function getHeaderInfo(
  tokens: PdfToken[],
  kind: 'teacher' | 'student',
  previousDividers: number[] | null
): { headerBottomY: number; dividers: number[] } {
  if (kind === 'teacher') {
    const anchor = tokens.find(
      (t) =>
        /^Designation$/i.test(t.str) ||
        /^Teacher\s*\/\s*Staff\s*Name$/i.test(t.str) ||
        /^Assigned\s*Password$/i.test(t.str)
    );

    if (!anchor) {
      return {
        headerBottomY: previousDividers ? Infinity : 580,
        dividers: previousDividers || buildMonotonicDividers([42, 110, 195, 285, 368, 435, 505]),
      };
    }

    const headerY = anchor.y;
    // Tight vertical tolerance so section banners above the table (e.g. "PART 1: ... STAFF CREDENTIALS") never bleed into header detection
    const band = tokens.filter(
      (t) =>
        Math.abs(t.y - headerY) <= 8 &&
        !/PART\s*1|CREDENTIALS|MEMBERS/i.test(t.str)
    );

    const findCenter = (re: RegExp, fallback: number, minX = 0, maxX = Infinity) => {
      const matches = band
        .filter((t) => t.cx >= minX && t.cx <= maxX && re.test(t.str))
        .sort((a, b) => a.cx - b.cx);
      if (matches.length === 0) return Math.max(fallback, minX + 5);
      return matches[0].cx;
    };

    const cxSno = findCenter(/^#$/, 42, 0, 75);
    const cxDesig = findCenter(/^Designation$/i, 195, cxSno + 80);
    const cxName = findCenter(
      /Teacher\s*\/\s*Staff|Teacher|Name/i,
      (cxSno + cxDesig) / 2,
      cxSno + 25,
      cxDesig - 15
    );
    const cxSubj = findCenter(/Subject/i, 285, cxDesig + 25);
    const cxUid = findCenter(/Login|User\s*ID/i, 368, cxSubj + 25);
    const cxMob = findCenter(/Mobile/i, 435, cxUid + 25);
    const cxPwd = findCenter(/Assigned|Password/i, 505, cxMob + 25);

    const teacherDividers = buildMonotonicDividers([
      cxSno,
      cxName,
      cxDesig,
      cxSubj,
      cxUid,
      cxMob,
      cxPwd,
    ]);
    teacherDividers[0] = Math.min(teacherDividers[0], cxSno + 20);

    return {
      headerBottomY: headerY - 12,
      dividers: teacherDividers,
    };
  }

  const anchor = tokens.find(
    (t) => /Father'?s Name/i.test(t.str) || /^DOB$/i.test(t.str) || /Contact No/i.test(t.str)
  );
  if (!anchor) {
    return {
      headerBottomY: previousDividers ? Infinity : 720,
      dividers: previousDividers || buildMonotonicDividers([38, 68, 128, 196, 282, 392, 466, 526]),
    };
  }

  const headerY = anchor.y;
  const band = tokens.filter(
    (t) =>
      Math.abs(t.y - headerY) <= 8 &&
      !/PART\s*2|CLASS\s+\d+TH|Organized/i.test(t.str)
  );

  const findCenter = (re: RegExp, fallback: number, minX = 0, maxX = Infinity) => {
    const matches = band
      .filter((t) => t.cx >= minX && t.cx <= maxX && re.test(t.str))
      .sort((a, b) => a.cx - b.cx);
    if (matches.length === 0) return Math.max(fallback, minX + 5);
    return matches[0].cx;
  };

  const cxSno = findCenter(/^#$/, 38, 0, 65);
  const cxClass = findCenter(/^Class$/i, 68, cxSno + 18);
  const cxStuId = findCenter(/Student ID|\(Login\)/i, 128, cxClass + 20);
  const cxPwd = findCenter(/^Password$/i, 196, cxStuId + 25);
  const cxName = findCenter(/Student Name/i, 282, cxPwd + 25);
  const cxFather = findCenter(/Father'?s Name/i, 392, cxName + 35);
  const cxDob = findCenter(/^DOB$/i, 466, cxFather + 25);
  const cxContact = findCenter(/Contact/i, 526, cxDob + 25);

  const studentDividers = buildMonotonicDividers([
    cxSno,
    cxClass,
    cxStuId,
    cxPwd,
    cxName,
    cxFather,
    cxDob,
    cxContact,
  ]);
  studentDividers[0] = Math.min(studentDividers[0], cxSno + 18);

  return {
    headerBottomY: headerY - 12,
    dividers: studentDividers,
  };
}

export async function parseOfficialCredentialsPdf(
  file: File
): Promise<ParsedCredentialsPdfResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const teachers: ParsedPdfTeacher[] = [];
  const rawStudents: ParsedPdfStudent[] = [];
  let lastTeacherDividers: number[] | null = null;
  let lastStudentDividers: number[] | null = null;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const tokens: PdfToken[] = [];

    for (const item of content.items) {
      if (!('str' in item) || !('transform' in item)) continue;
      const str = String(item.str || '').trim();
      if (!str) continue;
      const x = Number(item.transform[4]) || 0;
      const y = Number(item.transform[5]) || 0;
      const w = Math.max(0, Number((item as { width?: number }).width) || 0);
      tokens.push({ str, x, y, w, cx: x + w / 2 });
    }

    const teacherAnchors = tokens
      .filter((t) => /^Teach@\d{3,8}$/i.test(t.str))
      .sort((a, b) => b.y - a.y);

    if (teacherAnchors.length > 0) {
      const { headerBottomY, dividers } = getHeaderInfo(tokens, 'teacher', lastTeacherDividers);
      lastTeacherDividers = dividers;

      const bodyTokens = tokens.filter(
        (t) =>
          t.y <= headerBottomY &&
          !/^(#|Teacher\s*\/\s*Staff\s*Name|Designation|Subject|Login\s*\(User ID\)|Mobile No|Assigned Password)$/i.test(
            t.str
          )
      );
      const rows = assignRowsByAnchors(bodyTokens, teacherAnchors);

      rows.forEach((rowTokens, idx) => {
        const anchor = teacherAnchors[idx];
        const snoTokens = rowTokens.filter(
          (t) => t.cx < dividers[0] && /^\d{1,2}$/.test(t.str)
        );
        const nameTokens = rowTokens.filter(
          (t) =>
            t.cx < dividers[1] && !(t.cx < dividers[0] && /^\d{1,2}$/.test(t.str))
        );
        const desigTokens = rowTokens.filter((t) => t.cx >= dividers[1] && t.cx < dividers[2]);
        const subjTokens = rowTokens.filter((t) => t.cx >= dividers[2] && t.cx < dividers[3]);
        const uidTokens = rowTokens.filter((t) => t.cx >= dividers[3] && t.cx < dividers[4]);
        const mobTokens = rowTokens.filter((t) => t.cx >= dividers[4] && t.cx < dividers[5]);

        const sno = Number(joinTokens(snoTokens).replace(/\D/g, '')) || teachers.length + 1;
        const name = clampStr(joinTokens(nameTokens), FIELD_LIMITS.nameMax);
        const designation = clampStr(joinTokens(desigTokens) || 'Teacher', 80);
        const subject = clampStr(joinTokens(subjTokens), 80);

        // Numeric regex backups right-to-left from Teach@XXXX anchor
        const numericCandidates = rowTokens
          .filter((t) => t.cx < anchor.cx && /^\d{7,10}$/.test(t.str))
          .sort((a, b) => a.cx - b.cx);

        const uidFromCol = joinTokens(uidTokens).replace(/\D/g, '');
        const uidFallback =
          numericCandidates.length >= 2
            ? numericCandidates[0].str
            : numericCandidates.find((t) => t.cx < dividers[4])?.str || '';
        const teacherId = sanitizeId(
          /^\d{7,10}$/.test(uidFromCol) ? uidFromCol : uidFallback,
          FIELD_LIMITS.idMax
        );

        const mobFromCol = joinTokens(mobTokens).replace(/\D/g, '');
        const mobFallback =
          numericCandidates.length >= 2
            ? numericCandidates[numericCandidates.length - 1].str
            : '';
        const mobile = clampStr(
          /^\d{10}$/.test(mobFromCol) ? mobFromCol : mobFallback,
          FIELD_LIMITS.mobileMax
        );

        if (teacherId && name) {
          teachers.push({
            teacherId,
            sno,
            name,
            designation,
            subject,
            mobile,
            postingStatus: 'Working',
            password: anchor.str.trim(),
          });
        }
      });
    }

    const studentAnchors = tokens
      .filter((t) => /^Std@\d{3,8}$/i.test(t.str))
      .sort((a, b) => b.y - a.y);

    if (studentAnchors.length > 0) {
      const { headerBottomY, dividers } = getHeaderInfo(tokens, 'student', lastStudentDividers);
      lastStudentDividers = dividers;

      const bodyTokens = tokens.filter(
        (t) =>
          t.y <= headerBottomY &&
          !/^CLASS\s+\d+TH/i.test(t.str) &&
          !/^PART\s+2:/i.test(t.str) &&
          !/^Organized\s+Class-by-Class/i.test(t.str) &&
          !/^(#|Class|Student ID|\(Login\)|Password|Student Name|Father'?s Name|DOB|Contact No)$/i.test(
            t.str
          )
      );
      const rows = assignRowsByAnchors(bodyTokens, studentAnchors);

      rows.forEach((rowTokens) => {
        const anchor =
          rowTokens.find((t) => /^Std@\d{3,8}$/i.test(t.str)) ||
          studentAnchors[0];
        const snoTokens = rowTokens.filter((t) => t.cx < dividers[0]);
        const classTokens = rowTokens.filter((t) => t.cx >= dividers[0] && t.cx < dividers[1]);
        const stuIdTokens = rowTokens.filter((t) => t.cx >= dividers[1] && t.cx < dividers[2]);
        const nameTokens = rowTokens.filter((t) => t.cx >= dividers[3] && t.cx < dividers[4]);
        const fatherTokens = rowTokens.filter((t) => t.cx >= dividers[4] && t.cx < dividers[5]);
        const dobTokens = rowTokens.filter((t) => t.cx >= dividers[5] && t.cx < dividers[6]);
        const contactTokens = rowTokens.filter((t) => t.cx >= dividers[6]);

        const sno = Number(joinTokens(snoTokens).replace(/\D/g, '')) || rawStudents.length + 1;
        const { className, section } = splitClassAndSection(joinTokens(classTokens));

        const idFromCol = joinTokens(stuIdTokens).replace(/\D/g, '');
        const idFallback =
          rowTokens.find((t) => /^\d{6,11}$/.test(t.str) && t.cx < anchor.cx)?.str || '';
        const studentId = sanitizeId(idFromCol || idFallback, FIELD_LIMITS.idMax);

        const name = clampStr(joinTokens(nameTokens), FIELD_LIMITS.nameMax);
        const fatherName = clampStr(joinTokens(fatherTokens), FIELD_LIMITS.nameMax);
        const dob = clampStr(joinTokens(dobTokens, true), 30);
        const contactNo = clampStr(joinTokens(contactTokens).replace(/\D/g, ''), FIELD_LIMITS.mobileMax);

        if (studentId && name) {
          rawStudents.push({
            studentId,
            sno,
            name,
            fatherName,
            motherName: '',
            dob,
            gender: '',
            className,
            section,
            stream: '',
            category: '',
            medium: '',
            admissionNo: studentId,
            admissionDate: '',
            address: '',
            contactNo,
            linkedEmail: '',
            linkedUid: '',
            password: anchor.str.trim(),
          });
        }
      });
    }
  }

  const seenStudents = new Map<string, ParsedPdfStudent>();
  let skippedDuplicateStudents = 0;
  for (const stu of rawStudents) {
    if (seenStudents.has(stu.studentId)) {
      skippedDuplicateStudents += 1;
      continue;
    }
    seenStudents.set(stu.studentId, stu);
  }

  const seenTeachers = new Map<string, ParsedPdfTeacher>();
  for (const t of teachers) {
    if (!seenTeachers.has(t.teacherId)) {
      seenTeachers.set(t.teacherId, t);
    }
  }

  return {
    teachers: Array.from(seenTeachers.values()),
    students: Array.from(seenStudents.values()),
    totalStudentRows: rawStudents.length,
    skippedDuplicateStudents,
  };
}
