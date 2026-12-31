import type { AuthUser } from '../../../common/auth';
import type { ProfileFacade } from '../../profile/application/profile.facade';
import type { ExamAttemptRecord } from '../domain/attempt';
import type { ExamQuestionLink, ExamRecord } from '../domain/exam';
import type { ExamRepository } from '../infrastructure/persistence/exam.repository';
import { InMemoryExamAttemptRepository } from '../testing/in-memory-exam-attempt.repository';
import { makeQuestion } from '../testing/in-memory-exam.repository';
import { GetStudentExamAnalyticsUseCase } from './get-student-exam-analytics.use-case';

const STUDENT_ID = '11111111-1111-1111-1111-111111111111';

const student: AuthUser = {
  id: STUDENT_ID,
  role: 'student',
  email: 'student@nowvis.app',
  status: 'active',
};

function examRecord(
  id: string,
  title: string,
  subject: string,
  questions: ExamQuestionLink[] = [],
): ExamRecord {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    creatorUserId: '33333333-3333-3333-3333-333333333333',
    ownerStudentId: null,
    title,
    grade: 9,
    subject,
    topic: null,
    difficulty: null,
    status: 'ready',
    questionCount: questions.length > 0 ? questions.length : 1,
    includeAnswerKey: false,
    access: 'public',
    durationMinutes: null,
    createdAt: now,
    updatedAt: now,
    questions,
  };
}

function questionLink(
  id: string,
  topic: string,
  wrongText: string,
  sortOrder = 1,
): ExamQuestionLink {
  const question = makeQuestion({
    id: `bank-${id}`,
    topic,
    correctKey: 'a',
    choices: [
      { key: 'a', text: 'پاسخ درست' },
      { key: 'b', text: wrongText },
    ],
  });
  return { id, questionId: question.id, sortOrder, points: 1, question };
}

type AnswerDraft = {
  examQuestionId: string;
  selectedKey: string | null;
  isCorrect: boolean | null;
};

function wrong(examQuestionId: string): AnswerDraft {
  return { examQuestionId, selectedKey: 'b', isCorrect: false };
}

function correct(examQuestionId: string): AnswerDraft {
  return { examQuestionId, selectedKey: 'a', isCorrect: true };
}

function buildUseCase(
  exams: ExamRecord[],
  seeded: ExamAttemptRecord[],
  returnedOrder?: ExamRecord[],
) {
  const byId = new Map(exams.map((exam) => [exam.id, exam]));
  const findByIds = jest.fn((ids: string[]) =>
    Promise.resolve(
      returnedOrder ??
        ids
          .map((id) => byId.get(id))
          .filter((exam): exam is ExamRecord => Boolean(exam)),
    ),
  );
  const examRepo = {
    findById: jest.fn(() => Promise.resolve(null)),
    findByIds,
  } as unknown as ExamRepository;
  const attempts = new InMemoryExamAttemptRepository();
  for (const seededAttempt of seeded) attempts.seed(seededAttempt);
  const useCase = new GetStudentExamAnalyticsUseCase(
    examRepo,
    attempts,
    {} as unknown as ProfileFacade,
  );
  return { useCase, findByIds };
}

function attempt(
  id: string,
  examId: string,
  startedAt: string,
  score: number,
  answers: AnswerDraft[] = [],
): ExamAttemptRecord {
  const at = new Date(startedAt);
  return {
    id,
    examId,
    studentId: STUDENT_ID,
    status: 'submitted',
    startedAt: at,
    submittedAt: at,
    gradedAt: at,
    durationSeconds: null,
    score,
    maxScore: 100,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    createdAt: at,
    updatedAt: at,
    answers: answers.map((answer) => ({
      id: `${id}-${answer.examQuestionId}`,
      attemptId: id,
      examQuestionId: answer.examQuestionId,
      selectedKey: answer.selectedKey,
      essayText: null,
      isCorrect: answer.isCorrect,
      awardedPoints: answer.isCorrect ? 1 : 0,
      grader: 'auto' as const,
      gradedAt: at,
      updatedAt: at,
    })),
  };
}

describe('GetStudentExamAnalyticsUseCase trend subjects (#21)', () => {
  it('returns the exam subject on every trend row, falling back to سایر', async () => {
    const examsById = new Map([
      ['exam-math', examRecord('exam-math', 'آزمون ریاضی', 'math')],
      ['exam-science', examRecord('exam-science', 'آزمون علوم', 'science')],
    ]);
    const findById = jest.fn((id: string) =>
      Promise.resolve(examsById.get(id) ?? null),
    );
    const findByIds = jest.fn((ids: string[]) =>
      Promise.resolve(
        ids
          .map((id) => examsById.get(id))
          .filter((exam): exam is ExamRecord => Boolean(exam)),
      ),
    );
    const exams = { findById, findByIds } as unknown as ExamRepository;
    const attempts = new InMemoryExamAttemptRepository();
    attempts.seed(attempt('a1', 'exam-math', '2026-01-10T08:00:00.000Z', 40));
    attempts.seed(
      attempt('a2', 'exam-science', '2026-01-12T08:00:00.000Z', 90),
    );
    // Exam deleted after the attempt: same fallback as subjects aggregation.
    attempts.seed(attempt('a3', 'exam-gone', '2026-01-20T08:00:00.000Z', 50));
    const profiles = {} as unknown as ProfileFacade;
    const useCase = new GetStudentExamAnalyticsUseCase(
      exams,
      attempts,
      profiles,
    );

    const analytics = await useCase.execute(student, {
      studentId: STUDENT_ID,
      from: '2026-01-01',
      to: '2026-03-31',
    });

    expect(analytics.trend.map((point) => point.subject)).toEqual([
      'math',
      'science',
      'سایر',
    ]);
    expect(analytics.subjects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ subject: 'math', attempts: 1 }),
        expect.objectContaining({ subject: 'science', attempts: 1 }),
        expect.objectContaining({ subject: 'سایر', attempts: 1 }),
      ]),
    );
    // #28: one batch query for all distinct exams — no per-exam findById.
    expect(findByIds).toHaveBeenCalledTimes(1);
    expect(findByIds.mock.calls[0][0]).toEqual(
      expect.arrayContaining(['exam-math', 'exam-science', 'exam-gone']),
    );
    expect(findByIds.mock.calls[0][0]).toHaveLength(3);
    expect(findById).not.toHaveBeenCalled();
  });

  it('fetches a repeated exam once via a single findByIds call (#28)', async () => {
    const examsById = new Map([
      ['exam-math', examRecord('exam-math', 'آزمون ریاضی', 'math')],
    ]);
    const findByIds = jest.fn((ids: string[]) =>
      Promise.resolve(
        ids
          .map((id) => examsById.get(id))
          .filter((exam): exam is ExamRecord => Boolean(exam)),
      ),
    );
    const exams = {
      findById: jest.fn(() => Promise.resolve(null)),
      findByIds,
    } as unknown as ExamRepository;
    const attempts = new InMemoryExamAttemptRepository();
    attempts.seed(attempt('a1', 'exam-math', '2026-01-10T08:00:00.000Z', 40));
    attempts.seed(attempt('a2', 'exam-math', '2026-01-12T08:00:00.000Z', 80));
    const profiles = {} as unknown as ProfileFacade;
    const useCase = new GetStudentExamAnalyticsUseCase(
      exams,
      attempts,
      profiles,
    );

    const analytics = await useCase.execute(student, {
      studentId: STUDENT_ID,
      from: '2026-01-01',
      to: '2026-03-31',
    });

    expect(findByIds).toHaveBeenCalledTimes(1);
    expect(findByIds).toHaveBeenCalledWith(['exam-math']);
    expect(analytics.trend.map((point) => point.subject)).toEqual([
      'math',
      'math',
    ]);
    expect(analytics.subjects).toEqual([
      { subject: 'math', averagePercent: 60, attempts: 2 },
    ]);
  });

  it('groups topics by largest-answered exam and ranks misconceptions by frequency then first-seen (cap 2)', async () => {
    const mathExam = examRecord('exam-1', 'آزمون ریاضی', 'math', [
      questionLink('q1', 'معادله', 'دام الف', 1),
      questionLink('q2', 'معادله', 'دام ب', 2),
      questionLink('q3', 'معادله', 'دام ب', 3),
      questionLink('q4', 'معادله', 'دام ج', 4),
    ]);
    const scienceExam = examRecord('exam-2', 'آزمون علوم', 'science', [
      questionLink('q5', 'معادله', 'دام د', 1),
      questionLink('q6', 'مثلثات', 'دام ه', 2),
    ]);
    const { useCase } = buildUseCase(
      [mathExam, scienceExam],
      [
        attempt('a1', 'exam-1', '2026-01-10T08:00:00.000Z', 0, [
          wrong('q1'),
          wrong('q2'),
          wrong('q3'),
          wrong('q4'),
        ]),
        attempt('a2', 'exam-2', '2026-01-11T08:00:00.000Z', 50, [
          wrong('q5'),
          correct('q6'),
        ]),
      ],
    );

    const analytics = await useCase.execute(student, {
      studentId: STUDENT_ID,
      from: '2026-01-01',
      to: '2026-03-31',
    });

    const byTopic = new Map(analytics.topics.map((row) => [row.topic, row]));
    // math contributed 4 answered vs science 1, so math wins the topic.
    // 'دام ب' appears on 2 questions, ahead of first-seen 'دام الف';
    // 'دام ج'/'دام د' fall off the cap of 2.
    expect(byTopic.get('معادله')).toEqual({
      topic: 'معادله',
      answered: 5,
      correctRate: 0,
      subject: 'math',
      misconceptions: ['دام ب', 'دام الف'],
    });
    // Always present even when there is no misconception.
    expect(byTopic.get('مثلثات')).toEqual({
      topic: 'مثلثات',
      answered: 1,
      correctRate: 100,
      subject: 'science',
      misconceptions: [],
    });
  });

  it('breaks subject ties by smallest examId regardless of findByIds order', async () => {
    const mathExam = examRecord('exam-a', 'آزمون ریاضی', 'math', [
      questionLink('q1', 'کسر', 'دام کسر الف', 1),
    ]);
    const scienceExam = examRecord('exam-b', 'آزمون علوم', 'science', [
      questionLink('q2', 'کسر', 'دام کسر ب', 1),
    ]);
    const { useCase } = buildUseCase(
      [mathExam, scienceExam],
      [
        attempt('a1', 'exam-a', '2026-01-10T08:00:00.000Z', 0, [wrong('q1')]),
        attempt('a2', 'exam-b', '2026-01-11T08:00:00.000Z', 0, [wrong('q2')]),
      ],
      // Repository returns rows in reverse order; result must not flip.
      [scienceExam, mathExam],
    );

    const analytics = await useCase.execute(student, {
      studentId: STUDENT_ID,
      from: '2026-01-01',
      to: '2026-03-31',
    });

    expect(analytics.topics).toEqual([
      {
        topic: 'کسر',
        answered: 2,
        correctRate: 0,
        subject: 'math',
        misconceptions: ['دام کسر الف', 'دام کسر ب'],
      },
    ]);
  });

  it('returns null subject and empty misconceptions for unanswered, blank-subject and whitespace-misconception topics', async () => {
    const blankSubjectExam = examRecord('exam-blank', 'آزمون بدون درس', '', [
      questionLink('q1', 'کسر', 'دام کسر', 1),
      questionLink('q2', 'هندسه', 'دام هندسه', 2),
      questionLink('q3', 'نجوم', '   ', 3),
    ]);
    const { useCase } = buildUseCase(
      [blankSubjectExam],
      [
        attempt('a1', 'exam-blank', '2026-01-10T08:00:00.000Z', 0, [
          wrong('q1'),
          {
            examQuestionId: 'q2',
            selectedKey: null,
            isCorrect: null,
          },
          wrong('q3'),
        ]),
      ],
    );

    const analytics = await useCase.execute(student, {
      studentId: STUDENT_ID,
      from: '2026-01-01',
      to: '2026-03-31',
    });

    const byTopic = new Map(analytics.topics.map((row) => [row.topic, row]));
    // Winning exam has a blank subject: null, not the 'سایر' trend fallback.
    expect(byTopic.get('کسر')).toEqual({
      topic: 'کسر',
      answered: 1,
      correctRate: 0,
      subject: null,
      misconceptions: ['دام کسر'],
    });
    // No answered contributor at all.
    expect(byTopic.get('هندسه')).toEqual({
      topic: 'هندسه',
      answered: 0,
      correctRate: 0,
      subject: null,
      misconceptions: [],
    });
    // Whitespace-only misconception text is dropped.
    expect(byTopic.get('نجوم')).toEqual({
      topic: 'نجوم',
      answered: 1,
      correctRate: 0,
      subject: null,
      misconceptions: [],
    });
  });
});
