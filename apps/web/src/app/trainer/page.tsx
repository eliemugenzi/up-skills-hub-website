import { redirect } from 'next/navigation';

/** The review queue (TR1) becomes the trainer's home with certificate requests; until then, TR2. */
export default function TrainerHome() {
  redirect('/trainer/people');
}
