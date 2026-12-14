import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';

interface SectionHeadingProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeading({ eyebrow, title, subtitle, align = 'center', className = '' }: SectionHeadingProps) {
  const isCenter = align === 'center';

  return (
    <div className={`${isCenter ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'} ${className}`}>
      {eyebrow ? (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className={`eyebrow flex items-center gap-2 ${isCenter ? 'justify-center' : ''}`}
        >
          <Heart size={12} className="text-blush-500" fill="currentColor" strokeWidth={0} />
          {eyebrow}
        </motion.p>
      ) : null}
      <h2 className="mt-3 text-balance text-3xl leading-[1.12] sm:text-4xl lg:text-[2.75rem]">{title}</h2>
      {subtitle ? <p className="mt-4 text-sm leading-relaxed text-ink-300 sm:text-base">{subtitle}</p> : null}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="surface relative overflow-hidden px-8 py-14 text-center">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-blush-200/60 blur-2xl" />
      <div className="relative mx-auto flex max-w-md flex-col items-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-blush-200 to-cream-200 text-blush-600 shadow-soft">
          {icon ?? <Heart size={26} strokeWidth={1.6} />}
        </div>
        <h3 className="mt-5 text-xl">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">{description}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}

export function Divider({ children }: { children?: ReactNode }) {
  return (
    <div className="divider-heart">
      <Heart size={14} fill="currentColor" strokeWidth={0} />
      {children ? <span className="text-[10px] uppercase tracking-[0.32em] text-ink-200">{children}</span> : null}
      <Heart size={14} fill="currentColor" strokeWidth={0} />
    </div>
  );
}

export default SectionHeading;
