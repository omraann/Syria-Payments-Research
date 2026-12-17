import { Link } from 'react-router-dom';
import { usePublicSettings } from '../lib/publicSettings';

export default function Footer() {
  const s = usePublicSettings();
  return (
    <footer className="border-t border-line px-5 py-6 text-[13px] leading-6 text-ink-mute">
      <div className="mx-auto max-w-xl space-y-2">
        <p>
          هذه مبادرة بحثية مستقلة{s?.organizer_name ? ` بإدارة ${s.organizer_name}` : ''}، وليست خدمة مصرفية أو خدمة دفع عاملة.
          لا نقدّم حالياً أي حسابات أو بطاقات أو خدمات مالية، ولا تربطنا شراكة معلنة مع أي مصرف.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link to="/privacy" className="underline underline-offset-4 hover:text-ink">إشعار الخصوصية</Link>
          {s?.contact_email && (
            <a href={`mailto:${s.contact_email}`} className="underline underline-offset-4 hover:text-ink" dir="ltr">{s.contact_email}</a>
          )}
        </p>
      </div>
    </footer>
  );
}
