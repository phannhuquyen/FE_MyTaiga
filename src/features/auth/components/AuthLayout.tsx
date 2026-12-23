import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/icons/icon.js'
import '../auth.css'

export interface AuthLayoutProps {
  children: ReactNode
}

function BrandMark() {
  return (
    <span className="flex h-[26px] w-[26px] items-center justify-center rounded-md bg-primary-500 text-whiteboard" aria-hidden="true">
      <Icon name="brand-mark" size={24} />
    </span>
  )
}

function ProductPreview() {
  return (
    <div className="w-full" aria-label="Minh họa bảng công việc ScrumBan Flow">
      <div className="rounded-2xl border border-white/80 bg-whiteboard p-[14px] shadow-lg shadow-secondary-900/10">
        <div className="flex items-center justify-between text-label-default text-neutral-700">
          <span className="font-semibold">Sprint 12</span>
          <span className="text-neutral-500">Còn 4 ngày</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-200">
          <div className="h-full w-2/3 rounded-full bg-primary-500" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-label-meta text-neutral-600">
          <div>
            <div className="mb-2 flex justify-between"><span>Cần làm</span><span>3</span></div>
            <div className="space-y-1.5">
              <PreviewTask> Lọc backlog</PreviewTask>
              <PreviewTask>Đăng nhập SSO</PreviewTask>
            </div>
          </div>
          <div>
            <div className="mb-2 flex justify-between"><span>Đang làm</span><span className="rounded-full bg-primary-100 px-1.5 text-primary-700">WIP 2/3</span></div>
            <div className="space-y-1.5">
              <PreviewTask accent> Báo cáo burndown</PreviewTask>
              <PreviewTask>Chat dự án</PreviewTask>
            </div>
          </div>
          <div>
            <div className="mb-2 flex justify-between"><span>Hoàn thành</span><span>8</span></div>
            <div className="space-y-1.5">
              <PreviewTask>Tạo epic</PreviewTask>
              <PreviewTask>Phân quyền</PreviewTask>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {['Backlog', 'Sprint', 'Kanban', 'Bug', 'Metrics', 'Chat'].map((item) => (
          <span key={item} className="rounded-full border border-white/80 bg-white/80 px-3 py-1 text-label-meta text-neutral-600">
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function PreviewTask({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-lg border bg-whiteboard px-2 py-1.5 text-[11px] leading-tight text-neutral-700 ${accent ? 'border-primary-300' : 'border-paper-300'}`}>
      <span>{children}</span>
      <span className={`mt-1.5 block h-1 w-1/2 rounded-full ${accent ? 'bg-primary-400' : 'bg-paper-400'}`} />
    </div>
  )
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="auth-shell min-h-screen bg-whiteboard font-sans antialiased text-neutral-800 md:grid md:grid-cols-[0.88fr_1fr] md:gap-4 md:pl-3 md:pr-[14px]">
      <section className="flex min-h-screen flex-col px-6 py-8 sm:px-10 md:px-[26px] md:pb-6 md:pt-[60px]">
        <header>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="ScrumBan Flow">
            <BrandMark />
            <span className="text-headline-sm font-bold tracking-tight text-neutral-900">ScrumBan Flow</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-10 md:translate-x-[3px] md:py-0">
          <div className="w-full max-w-[304px]">{children}</div>
        </main>

        <footer className="text-label-meta text-neutral-500">© 2025 ScrumBan Flow</footer>
      </section>

      <aside className="auth-promo-panel relative hidden items-center justify-center overflow-hidden rounded-[24px] px-[37px] py-12 md:sticky md:top-[49px] md:mb-[18px] md:mt-[49px] md:flex md:h-[calc(100vh-67px)] md:self-start">
        <div className="relative z-10 w-full max-w-[432px]">
          <div className="mb-5">
            <h2 className="max-w-[300px] text-[28px] font-bold leading-[1.15] tracking-tight text-neutral-900">
              Sprint có nhịp, công việc có dòng chảy.
            </h2>
            <p className="mt-2 max-w-[330px] text-body-sm leading-relaxed text-neutral-600">
              Lập kế hoạch sprint, theo dõi Kanban và phát hiện điểm nghẽn trên một bảng làm việc.
            </p>
          </div>
          <ProductPreview />
        </div>
      </aside>
    </div>
  )
}
