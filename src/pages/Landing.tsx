import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Gift, ShieldCheck } from 'lucide-react';
import Footer from './Footer';

export default function Landing() {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="px-5 pt-5">
        <div className="mx-auto flex max-w-xl items-center gap-2 text-sm font-semibold text-ink-soft">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-600" aria-hidden />
          دراسة واقع الدفع الإلكتروني في سوريا
        </div>
      </header>

      <main className="flex flex-1 items-center px-5 py-12">
        <div className="mx-auto w-full max-w-xl">
          <p className="mb-4 inline-block rounded border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-700">
            دراسة مستقلة للسوق السوري
          </p>
          <h1 className="text-[28px] font-bold leading-[1.45] sm:text-4xl sm:leading-[1.4]">
            الدفع الإلكتروني الدولي في سوريا. كيف يمكن أن يصبح أسهل؟
          </h1>
          <p className="mt-5 text-[17px] leading-8 text-ink-soft">
            نعمل على دراسة احتياجات الأفراد والشركات في سوريا فيما يتعلق بالدفع الإلكتروني الدولي واستقبال الأموال من الخارج، بهدف تقييم إمكانية تطوير حلول مالية رقمية بالتعاون مع مؤسسات مصرفية مرخّصة.
          </p>
          <p className="mt-3 text-[17px] leading-8 text-ink-soft">شاركنا تجربتك وساعدنا في فهم احتياجات السوق السوري.</p>

          <Link to={`/survey${search}`} className="btn-primary mt-8 w-full py-4 text-lg sm:w-auto sm:px-10">
            شارك في الدراسة
            <ArrowLeft size={20} aria-hidden />
          </Link>

          <ul className="mt-8 grid gap-3 text-[15px] text-ink-soft sm:grid-cols-3">
            <li className="flex items-center gap-2"><Clock size={17} className="text-emerald-600" aria-hidden />أقل من دقيقتين</li>
            <li className="flex items-center gap-2"><Gift size={17} className="text-emerald-600" aria-hidden />المشاركة مجانية</li>
            <li className="flex items-center gap-2"><ShieldCheck size={17} className="text-emerald-600" aria-hidden />لا نطلب بيانات مصرفية</li>
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
