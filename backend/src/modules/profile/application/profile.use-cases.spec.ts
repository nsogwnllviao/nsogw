import { ProfileDomainError } from '../domain/profile.errors';
import { GetMyChildrenUseCase } from './get-my-children.use-case';
import { GetMyProfileUseCase } from './get-my-profile.use-case';
import { UpdateMyProfileUseCase } from './update-my-profile.use-case';
import {
  InMemoryProfileRepository,
  makeParentUser,
  makeStudentUser,
} from '../testing/in-memory-profile.repository';

describe('Profile use cases', () => {
  let repo: InMemoryProfileRepository;
  let getMyProfile: GetMyProfileUseCase;
  let updateMyProfile: UpdateMyProfileUseCase;
  let getMyChildren: GetMyChildrenUseCase;

  beforeEach(() => {
    repo = new InMemoryProfileRepository();
    getMyProfile = new GetMyProfileUseCase(repo);
    updateMyProfile = new UpdateMyProfileUseCase(repo);
    getMyChildren = new GetMyChildrenUseCase(repo);
  });

  describe('GetMyProfileUseCase', () => {
    it('returns the current profile and ensures student shell', async () => {
      const student = makeStudentUser({ student: null });
      repo.seed(student);

      const view = await getMyProfile.execute({
        id: student.id,
        role: 'student',
        email: student.email,
        status: student.status,
      });

      expect(view.id).toBe(student.id);
      expect(view.student).toEqual(
        expect.objectContaining({ completed: false, subjects: [] }),
      );
    });

    it('throws when user is missing', async () => {
      await expect(
        getMyProfile.execute({
          id: '00000000-0000-0000-0000-000000000000',
          role: 'student',
          email: null,
          status: 'active',
        }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
  });

  describe('UpdateMyProfileUseCase — student', () => {
    it('completes student profile and allocates invite code', async () => {
      const student = makeStudentUser();
      repo.seed(student);

      const view = await updateMyProfile.execute(
        {
          id: student.id,
          role: 'student',
          email: student.email,
          status: student.status,
        },
        {
          fullName: 'آوا محمدی',
          phone: '09120000001',
          grade: 9,
          subjects: ['math', 'science'],
        },
      );

      expect(view.fullName).toBe('آوا محمدی');
      expect(view.phone).toBe('09120000001');
      expect(view.student?.completed).toBe(true);
      expect(view.student?.grade).toBe(9);
      expect(view.student?.inviteCode).toMatch(/^NOVIS-[A-Z0-9]{4}$/);
      expect(view.status).toBe('active');
    });

    it('requires track for grade 11', async () => {
      repo.seed(makeStudentUser());

      await expect(
        updateMyProfile.execute(
          {
            id: '11111111-1111-1111-1111-111111111111',
            role: 'student',
            email: 'student@novis.app',
            status: 'pending',
          },
          {
            fullName: 'آوا محمدی',
            grade: 11,
            subjects: ['math'],
          },
        ),
      ).rejects.toBeInstanceOf(ProfileDomainError);
    });

    it('preserves existing invite code on subsequent edits', async () => {
      repo.seed(
        makeStudentUser({
          student: {
            grade: 9,
            track: null,
            subjects: ['math'],
            inviteCode: 'NOVIS-9A2K',
            schoolName: null,
            birthYear: null,
            profileCompletedAt: new Date(),
          },
        }),
      );

      const view = await updateMyProfile.execute(
        {
          id: '11111111-1111-1111-1111-111111111111',
          role: 'student',
          email: 'student@novis.app',
          status: 'active',
        },
        {
          fullName: 'آوا محمدی',
          grade: 9,
          subjects: ['math', 'persian'],
        },
      );

      expect(view.student?.inviteCode).toBe('NOVIS-9A2K');
      expect(view.student?.subjects).toEqual(['math', 'persian']);
    });
  });

  describe('UpdateMyProfileUseCase — parent', () => {
    it('links parent to child via invite code', async () => {
      const student = makeStudentUser({
        student: {
          grade: 9,
          track: null,
          subjects: ['math'],
          inviteCode: 'NOVIS-9A2K',
          schoolName: null,
          birthYear: null,
          profileCompletedAt: new Date(),
        },
      });
      const parent = makeParentUser();
      repo.seed(student);
      repo.seed(parent);

      const view = await updateMyProfile.execute(
        {
          id: parent.id,
          role: 'parent',
          email: parent.email,
          status: parent.status,
        },
        {
          fullName: 'سارا محمدی',
          childInviteCode: 'novis-9a2k',
        },
      );

      expect(view.parent?.completed).toBe(true);
      expect(view.parent?.linkedChildrenCount).toBe(1);

      const children = await getMyChildren.execute({
        id: parent.id,
        role: 'parent',
        email: parent.email,
        status: 'active',
      });
      expect(children).toHaveLength(1);
      expect(children[0]?.id).toBe(student.id);
      expect(children[0]?.inviteCode).toBe('NOVIS-9A2K');
    });

    it('rejects unknown invite codes', async () => {
      repo.seed(makeParentUser());

      await expect(
        updateMyProfile.execute(
          {
            id: '22222222-2222-2222-2222-222222222222',
            role: 'parent',
            email: 'parent@novis.app',
            status: 'pending',
          },
          {
            fullName: 'سارا محمدی',
            childInviteCode: 'NOVIS-ZZZZ',
          },
        ),
      ).rejects.toMatchObject({ code: 'INVITE_NOT_FOUND' });
    });
  });

  describe('GetMyChildrenUseCase', () => {
    it('forbids non-parent roles', async () => {
      await expect(
        getMyChildren.execute({
          id: '11111111-1111-1111-1111-111111111111',
          role: 'student',
          email: 'student@novis.app',
          status: 'active',
        }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });
});
