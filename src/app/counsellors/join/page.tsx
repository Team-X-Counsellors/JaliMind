import type { Metadata } from 'next';
import CounsellorApplyForm from './CounsellorApplyForm';

export const metadata: Metadata = { title: 'Register as a counsellor | JaliMind' };

export default function CounsellorJoinPage() {
  return <CounsellorApplyForm />;
}
