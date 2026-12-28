import { redirect } from 'next/navigation';

/** FR-CRT-46: the review queue (TR1) is the trainer's home. */
export default function TrainerHome() {
  redirect('/trainer/requests');
}
