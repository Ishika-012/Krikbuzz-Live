import Navbar from './Navbar'
import Footer from './Footer'

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] flex flex-col">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer && (
            <div className="text-center text-sm text-slate-600">{footer}</div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}
