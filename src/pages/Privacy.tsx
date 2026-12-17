import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePublicSettings } from '../lib/publicSettings';

export default function Privacy() {
  const s = usePublicSettings();
  return (
    <main className="mx-auto max-w-xl px-5 py-10 text-[16px] leading-8 text-ink-soft">
      <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-ink-mute hover:text-ink">
        <ArrowRight size={16} aria-hidden /> العودة
      </Link>
      <h1 className="mb-6 text-2xl font-bold text-ink">إشعار الخصوصية</h1>

      <h2 className="mt-6 font-semibold text-ink">ما المعلومات التي نجمعها؟</h2>
      <p>إجاباتك على أسئلة الاستبيان دون اسم أو هوية، ومدة الإكمال، ومصدر الزيارة إن توفّر (مثل إنستغرام أو واتساب). نحتفظ بنسخة مشفّرة غير قابلة للعكس من عنوان الاتصال بالإنترنت لمنع الإرسال الآلي المتكرر فقط. لا نطلب أي بيانات مصرفية أو أرقام بطاقات أو وثائق هوية أو كلمات مرور.</p>

      <h2 className="mt-6 font-semibold text-ink">لماذا نجمعها؟</h2>
      <p>لفهم احتياجات الدفع الإلكتروني الدولي في سوريا وتقدير حجم الطلب عليها.</p>

      <h2 className="mt-6 font-semibold text-ink">معلومات التواصل اختيارية</h2>
      <p>الانضمام إلى قائمة الانتظار اختياري تماماً، ويمكنك إكمال الاستبيان دونه. إذا سجّلت، نستخدم اسمك وبريدك أو رقمك فقط للغرض الذي وافقت عليه صراحةً: إبلاغك بالمستجدات، أو دعوتك إلى مقابلة قصيرة.</p>

      <h2 className="mt-6 font-semibold text-ink">المشاركة مع الآخرين</h2>
      <p>لن تُنشر بيانات التواصل الفردية أو تُشارك علناً. قد نعرض نتائج إجمالية مجهولة الهوية على مؤسسات قد تصبح شريكة مستقبلاً، مثل المصارف المرخّصة، دون أي بيانات تدل على شخصك.</p>

      <h2 className="mt-6 font-semibold text-ink">حذف بياناتك</h2>
      <p>
        يمكنك طلب حذف معلومات التواصل الخاصة بك في أي وقت
        {s?.contact_email ? (
          <> بمراسلتنا على <a className="font-medium text-emerald-700 underline underline-offset-4" href={`mailto:${s.contact_email}`} dir="ltr">{s.contact_email}</a> مع ذكر البريد أو الرقم الذي سجّلت به.</>
        ) : (
          <> عبر وسيلة التواصل المنشورة في أسفل الموقع، مع ذكر البريد أو الرقم الذي سجّلت به.</>
        )}
      </p>

      <p className="mt-8 border-t border-line pt-6 text-[14px] text-ink-mute">
        هذه مبادرة بحثية مستقلة وليست خدمة مصرفية أو خدمة دفع عاملة.
      </p>
    </main>
  );
}
