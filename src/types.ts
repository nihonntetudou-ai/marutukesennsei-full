export type GradeLevel = '小4' | '小5' | '小6' | '中1' | '中2' | '中3';
export type Difficulty = '基礎' | '標準' | '応用';
export type Subject = '国語' | '算数・数学' | '英語' | '理科' | '社会';
export type MarkStatus = '○' | '△' | '×';
export type PaperSize = 'A4' | 'B5' | 'B4';

export interface ProblemItem {
  id: string;
  subject: Subject;
  grade: GradeLevel;
  difficulty: Difficulty;
  unit: string;
  akitaTag: string;
  question: string;
  hint: string;
  answer: string;
  explanation: string;
  estimatedMinutes: number;
  sourceNoteId?: string;
}

export interface GradingResultItem {
  problemId: string;
  mark: MarkStatus;
  studentAnswerRead: string;
  reason: string;
  isHandwritingIssue: boolean;
}

export interface DailyPrint {
  id: string;
  weekId: string;
  dayIndex: number;
  dateStr: string;
  title: string;
  grade: GradeLevel;
  difficulty: Difficulty;
  problems: ProblemItem[];
  status: '未印刷' | '印刷済み' | '採点済み';
  gradedAt?: string;
  uploadedImageDataUrl?: string;
  gradingResults?: GradingResultItem[];
  handwritingQuality?: 'きれい' | 'ふつう' | '汚い・読みにくい';
  overallComment?: string;
}

export interface WrongProblemRecord {
  id: string;
  problem: ProblemItem;
  originalPrintId: string;
  originalDate: string;
  mark: '△' | '×';
  reason: string;
  isHandwritingIssue: boolean;
  reviewedCount: number;
  resolved: boolean;
}

export interface SchoolNote {
  id: string;
  createdAt: string;
  subject: Subject;
  title: string;
  memo: string;
  imageDataUrl?: string;
  extractedTopics: string[];
  aiSummary: string;
}

export interface StudySettings {
  studentName: string;
  grade: GradeLevel;
  difficulty: Difficulty;
  dailyTargetMinutes: number;
  dailyProblemCount: number;
  includeElementaryEnglish: boolean;
  subjects: Subject[];
  reminderEnabled: boolean;
  reminderTime: string;
  geminiApiKey: string;
  autoStepUpToJuniorHigh: boolean;
  paperSize: PaperSize;
  schoolName: string;
  className: string;
}

export interface StudyAdvice {
  generatedAt: string;
  studyTimeEvaluation: string;
  recommendedMinutes: number;
  akitaExamStrategy: string[];
  personalizedTips: string[];
  weakPointFocus: string;
}

export interface AppState {
  settings: StudySettings;
  weeklyPrints: DailyPrint[];
  wrongBank: WrongProblemRecord[];
  schoolNotes: SchoolNote[];
  lastAdvice?: StudyAdvice;
}
