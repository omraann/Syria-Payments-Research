import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="text-lg font-semibold">الصفحة غير موجودة</p>
      <Link to="/" className="btn-outline">الصفحة الرئيسية</Link>
    </main>
  );
}
