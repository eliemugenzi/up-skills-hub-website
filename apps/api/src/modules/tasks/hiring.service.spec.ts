import { ApplicationStatus, TaskStatus, TraineeApplicationStatus } from '@up-skills-hub/shared';
import { traineeStatus } from './hiring.service';

describe('traineeStatus (T3, FR-TRN-04)', () => {
  it('shows shortlisting as pending while the task is open', () => {
    expect(traineeStatus(ApplicationStatus.PENDING, TaskStatus.OPEN)).toBe(
      TraineeApplicationStatus.PENDING,
    );
    expect(traineeStatus(ApplicationStatus.SHORTLISTED, TaskStatus.OPEN)).toBe(
      TraineeApplicationStatus.PENDING,
    );
  });

  it('shows a decline and a hire of someone else as not selected', () => {
    expect(traineeStatus(ApplicationStatus.DECLINED, TaskStatus.OPEN)).toBe(
      TraineeApplicationStatus.NOT_SELECTED,
    );
    expect(traineeStatus(ApplicationStatus.NOT_SELECTED, TaskStatus.IN_PROGRESS)).toBe(
      TraineeApplicationStatus.NOT_SELECTED,
    );
  });

  it('shows the hire, whatever the task does next', () => {
    for (const task of [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.DISPUTED]) {
      expect(traineeStatus(ApplicationStatus.SELECTED, task)).toBe(TraineeApplicationStatus.HIRED);
    }
  });

  it('explains pending applications on tasks that ended', () => {
    expect(traineeStatus(ApplicationStatus.PENDING, TaskStatus.CANCELLED)).toBe(
      TraineeApplicationStatus.TASK_CANCELLED,
    );
    expect(traineeStatus(ApplicationStatus.SHORTLISTED, TaskStatus.EXPIRED)).toBe(
      TraineeApplicationStatus.TASK_CLOSED,
    );
  });

  it('keeps a withdrawal as withdrawn', () => {
    expect(traineeStatus(ApplicationStatus.WITHDRAWN, TaskStatus.CANCELLED)).toBe(
      TraineeApplicationStatus.WITHDRAWN,
    );
  });
});
