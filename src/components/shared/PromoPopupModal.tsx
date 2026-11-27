'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { X, Tag, Copy, Check, Sparkles, ArrowRight, ShoppingBag, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCartStore } from '@/store/useCartStore';
import { toast } from 'sonner';
import type { DiscountCoupon } from '@/app/x-factor-admin/discounts/actions';

export function PromoPopupModal() {
  const pathname = usePathname();
  const router = useRouter();
  const setPromoCode = useCartStore((state) => state.setPromoCode);

  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coupon, setCoupon] = useState<DiscountCoupon | null>({
    id: 'disc_bf30',
    code: 'BF30',
    discountType: 'percentage',
    discountValue: 30,
    firstTimeOnly: false,
    minOrderAmount: 0,
    isActive: true,
    usageCount: 0,
    description: 'Black Friday Sale — 30% OFF on entire cart',
    createdAt: '',
  });

  const isExcludedRoute =
    pathname?.startsWith('/x-factor-admin') || pathname?.startsWith('/order-confirmation');

  // Sync live BF30 coupon details & active status from Supabase database
  useEffect(() => {
    if (isExcludedRoute) return;
    let active = true;

    import('@/app/x-factor-admin/discounts/actions')
      .then(({ getFeaturedPromoAction }) => getFeaturedPromoAction('BF30'))
      .then((res) => {
        if (!active) return;
        if (res.success && res.featuredCoupon) {
          setCoupon(res.featuredCoupon);
        } else if (res.success && !res.featuredCoupon) {
          setCoupon(null);
        }
      })
      .catch(() => {
        // Keep default BF30 state if network hiccup
      });

    return () => {
      active = false;
    };
  }, [isExcludedRoute]);

  useEffect(() => {
    if (isExcludedRoute) return;

    let timer: NodeJS.Timeout;

    const scheduleOpen = (delayMs = 450) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          if (sessionStorage.getItem('xfactor_bf30_popup_seen') === 'true') return;
        } catch {
          // ignore
        }
        setIsOpen(true);
      }, delayMs);
    };

    const checkEntryFlow = () => {
      try {
        if (sessionStorage.getItem('xfactor_bf30_popup_seen') === 'true') return;

        const isResearchVerified = localStorage.getItem('xfactor_research_verified');
        if (!isResearchVerified) {
          const onVerified = () => scheduleOpen(400);
          window.addEventListener('xfactor_research_verified', onVerified, { once: true });
          return;
        }

        scheduleOpen(450);
      } catch {
        scheduleOpen(450);
      }
    };

    checkEntryFlow();

    const onManualOpen = () => setIsOpen(true);
    window.addEventListener('open-promo-modal', onManualOpen);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('open-promo-modal', onManualOpen);
    };
  }, [isExcludedRoute]);

  const markSeenAndClose = () => {
    try {
      sessionStorage.setItem('xfactor_bf30_popup_seen', 'true');
    } catch {
      // ignore
    }
    setIsOpen(false);
  };

  if (isExcludedRoute || !isOpen || !coupon || !coupon.isActive) return null;

  const discountHeadline =
    coupon.discountType === 'percentage'
      ? `${coupon.discountValue}% OFF`
      : `$${coupon.discountValue.toFixed(2)} OFF`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(coupon.code).catch(() => {});
    setPromoCode(coupon.code);
    setCopied(true);
    toast.success(`Black Friday code ${coupon.code} copied & saved for your cart!`);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleClaimAndShop = () => {
    navigator.clipboard.writeText(coupon.code).catch(() => {});
    setPromoCode(coupon.code);
    markSeenAndClose();
    toast.success(`${coupon.code} (${discountHeadline}) activated! Automatically applies at checkout.`);
    if (pathname !== '/shop' && pathname !== '/checkout') {
      router.push('/shop');
    }
  };

  return (
    <div className="fixed inset-0 z-[9992] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#08101d] border-2 border-amber-400/50 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl shadow-amber-950/50 text-foreground relative overflow-hidden">
        {/* Top Black Friday Accent Strip */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-cyan-400 to-amber-400" />
        <div className="absolute -top-24 -right-24 w-56 h-56 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-56 h-56 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={markSeenAndClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Close Black Friday offer popup"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Black Friday Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-wider mb-4">
          <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
          <span>Black Friday Sale — Live Now</span>
        </div>

        {/* Headline */}
        <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight leading-tight">
          Take <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-cyan-400">{discountHeadline}</span>
          <span className="block text-xl sm:text-2xl text-slate-100 mt-1">Your Entire Cart!</span>
        </h2>

        <p className="text-sm text-slate-300 leading-relaxed mt-3 mb-6">
          Celebrate Black Friday with <strong className="text-white">{discountHeadline}</strong> across our entire catalogue of high-purity laboratory research peptides.{' '}
          {coupon.minOrderAmount > 0
            ? `Valid on orders over $${coupon.minOrderAmount.toFixed(2)}.`
            : 'No minimum order — valid on every item in your cart!'}
        </p>

        {/* Interactive Coupon Box */}
        <div className="bg-[#050b14] border-2 border-dashed border-amber-400/60 rounded-xl p-4 mb-6 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-0.5">
              Black Friday Promo Code
            </span>
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-mono text-2xl font-extrabold tracking-widest text-amber-300">
                {coupon.code}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-xs transition-all cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col gap-2.5">
          <Button
            type="button"
            size="lg"
            onClick={handleClaimAndShop}
            className="w-full h-12 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold shadow-lg shadow-amber-900/40 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Apply {coupon.code} &amp; Shop {discountHeadline}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>

          <button
            type="button"
            onClick={markSeenAndClose}
            className="text-xs text-slate-400 hover:text-slate-200 py-1.5 transition-colors cursor-pointer flex items-center justify-center gap-1"
          >
            <Sparkles className="w-3 h-3 text-cyan-400" />
            <span>Continue browsing — orders &amp; express shipping active</span>
          </button>
        </div>
      </div>
    </div>
  );
}
