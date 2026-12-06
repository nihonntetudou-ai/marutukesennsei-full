export type GradeLevel = '小1' | '小2' | '小3' | '小4' | '小5' | '小6' | '中1' | '中2' | '中3';
export type Difficulty = '基礎' | '標準' | '応用';
export type Subject = '国語' | '算数・数学' | '英語' | '理科' | '社会';
export type MarkStatus = '○' | '△' | '×';
export type PaperSize = 'A4' | 'B5' | 'B4';
export type TeacherPersona = 'gentle' | 'cool' | 'passionate';
export type PlanId = 'free' | 'app_pro';
export type AccountRole = 'student' | 'parent' | 'teacher';
export type BillingCycle = 'pass_7d' | 'advance' | 'monthly' | 'yearly';

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: AccountRole;
  plan: PlanId;
  isGuest?: boolean;
  billingCycle?: BillingCycle;
  planExpiresAt?: string;
  promoUnlocked?: boolean;
  createdAt: string;
}
export type MistakeTag =
  | '計算ミス'
  | '単位・ケアレスミス'
  | '読み落とし'
  | '知識・理解不足';

export interface ProblemItem {
  id: string;
  subject: Subject;
  grade: GradeLevel;
  difficulty: Difficulty;
  unit: string;
  akitaTag: string;
  question: string;
  hint: string;
  hint2?: string;
  answer: string;
  explanation: string;
  estimatedMinutes: number;
  sourceNoteId?: string;
}

export interface RedPenAnnotation {
  id: string;
  problemId?: string;
  xPercent: number;
  yPercent: number;
  label: string;
  comment: string;
  type: 'circle' | 'underline' | 'pin';
}

export interface GradingResultItem {
  problemId: string;
  detectedSubject?: Subject;
  detectedQuestion?: string;
  mark: MarkStatus;
  studentAnswerRead: string;
  reason: string;
  isHandwritingIssue: boolean;
  mistakeTag?: MistakeTag;
  redPenTip?: string;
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
  layoutDiagnosis?: string;
  overallComment?: string;
  marginComment?: string;
  hanamaruEarned?: boolean;
  redPenAnnotations?: RedPenAnnotation[];
}

export interface WrongProblemRecord {
  id: string;
  problem: ProblemItem;
  originalPrintId: string;
  originalDate: string;
  createdAt?: string;
  mark: '△' | '×';
  reason: string;
  isHandwritingIssue: boolean;
  mistakeTag?: MistakeTag;
  redPenTip?: string;
  studentImageDataUrl?: string;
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

export type SubjectBalanceMode = 'even' | 'math_focus' | 'language_focus' | 'sci_soc_focus';
export type MathStyleMode = 'balanced' | 'calc_focus' | 'word_focus';
export type MoodLevel = 'low' | 'normal' | 'high';
export type StoryTheme = 'standard' | 'rpg' | 'sports' | 'cooking' | 'mystery';

export interface StudySettings {
  studentName: string;
  targetPrefecture?: string;
  grade: GradeLevel;
  difficulty: Difficulty;
  dailyTargetMinutes: number;
  dailyProblemCount: number;
  includeElementaryEnglish: boolean;
  subjects: Subject[];
  subjectBalance?: SubjectBalanceMode;
  mathStyle?: MathStyleMode;
  moodLevel?: MoodLevel;
  storyTheme?: StoryTheme;
  reminderEnabled: boolean;
  reminderTime: string;
  geminiApiKey: string;
  hasGeminiApiKey?: boolean;
  clearGeminiApiKey?: boolean;
  autoStepUpToJuniorHigh: boolean;
  paperSize: PaperSize;
  schoolName: string;
  className: string;
  teacherPersona: TeacherPersona;
}

export interface StudyAdvice {
  generatedAt: string;
  studyTimeEvaluation: string;
  recommendedMinutes: number;
  akitaExamStrategy: string[];
  personalizedTips: string[];
  weakPointFocus: string;
}

export interface MonthlyReportData {
  target_month: string;
  teacher_persona: TeacherPersona;
  summary: {
    study_days: number;
    total_questions: number;
    accuracy_rate: number;
    diff_from_last_month: string;
    hanamaru_count: number;
  };
  subject_scores: {
    math: number;
    english: number;
    japanese: number;
    science: number;
    social: number;
  };
  mistake_breakdown: {
    calculation_error: number;
    careless_unit_spelling: number;
    misreading: number;
    knowledge_gap: number;
  };
  predicted_score: {
    current: number;
    potential_without_careless: number;
  };
  weak_topics: {
    subject: string;
    topic: string;
    accuracy: number;
  }[];
  weekly_trend: {
    label: string;
    accuracy: number;
  }[];
  monthly_history?: {
    month: string;
    label: string;
    accuracy: number;
    total_questions: number;
  }[];
  teacher_comment: string;
}

export interface AiGaugeState {
  remainingPercent: number;
  usedPoints: number;
  maxPoints: number;
  tierMultiplier: 1 | 3 | 6;
  tierLabel: string;
  resetAt: string;
  daysUntilReset: number;
}

export interface AppState {
  user?: UserAccount;
  settings: StudySettings;
  weeklyPrints: DailyPrint[];
  wrongBank: WrongProblemRecord[];
  schoolNotes: SchoolNote[];
  lastAdvice?: StudyAdvice;
  aiGauge?: AiGaugeState;
}
