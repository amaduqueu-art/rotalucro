'use client';

import { Check, Crown, LockKeyhole, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { PRO_FEATURES } from '@/lib/saas/plans';
import { cn } from '@/lib/utils';

export function ProBadge({
  label = 'Pro',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-accent',
        className,
      )}
    >
      <Crown className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function ProGateDialog({
  open,
  onClose,
  title = 'Recurso exclusivo do Pro',
  description,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Sparkles className="size-4 text-accent" aria-hidden="true" />
            No Pro você desbloqueia
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {PRO_FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check
                  className="mt-0.5 size-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-2">
          <Link
            href="/assinatura"
            onClick={onClose}
            className={buttonVariants({ variant: 'accent', size: 'lg' })}
          >
            <Crown aria-hidden="true" />
            Assinar o Pro
          </Link>
          <Button variant="outline" size="lg" onClick={onClose}>
            Agora não
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          A partir de R$ 19,90/mês. Cancele quando quiser.
        </p>
      </div>
    </Modal>
  );
}

export function LockedFeatureCard({
  title,
  description,
  onUpgrade,
}: {
  title: string;
  description: string;
  onUpgrade: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-accent/40 bg-accent/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-bold">
            <LockKeyhole className="size-4 text-accent" aria-hidden="true" />
            {title}
            <ProBadge className="ml-1" />
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <Button variant="accent" size="sm" onClick={onUpgrade} className="shrink-0">
          <Crown aria-hidden="true" />
          Desbloquear
        </Button>
      </div>
    </div>
  );
}
