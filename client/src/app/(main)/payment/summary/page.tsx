'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  getSubscriptionPlans,
  mockPayment,
  validateCoupon,
  zarinpalPaymentRequest,
} from '@/lib/api';
import {
  MOCK_PAYMENT_ENABLED,
  ZARINPAL_PAYMENT_ENABLED,
  PAYMENT_GATEWAY_INACTIVE_MESSAGE,
} from '@/lib/apiBase';
import { FaTag, FaCheckCircle, FaArrowRight } from 'react-icons/fa';

export default function CheckoutSummaryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  const planId = searchParams.get('planId');
  const duration = Number(searchParams.get('duration')) || 1;

  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [couponStatus, setCouponStatus] = useState<
    'idle' | 'validating' | 'valid' | 'invalid'
  >('idle');
  const [couponMessage, setCouponMessage] = useState('');
  const [discountData, setDiscountData] = useState<any>(null);

  // Fetch plan details
  useEffect(() => {
    if (!planId) {
      router.push('/pricing');
      return;
    }

    const fetchPlan = async () => {
      try {
        const res = await getSubscriptionPlans();
        if (res.success) {
          const selected = res.data.find((p: any) => p.id === planId);
          if (selected) {
            setPlan(selected);
          } else {
            router.push('/pricing'); // Plan not found
          }
        }
      } catch (err) {
      } finally {
        setLoading(false);
      }
    };
    fetchPlan();
  }, [planId, router]);

  const getBasePrice = () => {
    if (!plan) return 0;
    if (duration === 1) return plan.price.monthly;
    if (duration === 3) return plan.price.quarterly || plan.price.monthly * 3;
    if (duration === 6) return plan.price.semiannual || plan.price.monthly * 6;
    if (duration === 12) return plan.price.annual || plan.price.monthly * 12;
    return plan.price.monthly * duration;
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponStatus('validating');
    setCouponMessage('');

    try {
      const data = await validateCoupon(
        couponCode,
        planId!,
        duration,
        session?.user.accessToken
      );

      if (data.status === 'success' && data.data.valid) {
        setCouponStatus('valid');
        setDiscountData(data.data);
        setCouponMessage('کد تخفیف اعمال شد.');
      }
    } catch (err: any) {
      setCouponStatus('invalid');
      setDiscountData(null);
      setCouponMessage(err.response?.data?.message || 'کد تخفیف معتبر نیست.');
    }
  };

  const handlePayment = async () => {
    if (!MOCK_PAYMENT_ENABLED && !ZARINPAL_PAYMENT_ENABLED) return;
    if (!session) {
      return router.push('/login');
    }

    // Validate accessToken exists
    if (!session.user?.accessToken) {
      alert('خطا: توکن احراز هویت یافت نشد. لطفا دوباره وارد شوید.');
      router.push('/login');
      return;
    }

    const payload = {
      planId: planId!,
      duration: duration,
      // Only send couponCode if it was validated successfully
      couponCode: couponStatus === 'valid' ? couponCode : undefined,
    };

    try {
      if (ZARINPAL_PAYMENT_ENABLED) {
        // Real gateway: backend computes the amount and returns the
        // StartPay URL; settlement happens server-side on callback.
        const res = await zarinpalPaymentRequest(
          payload,
          session.user.accessToken
        );
        if (res.data?.paymentUrl) {
          window.location.href = res.data.paymentUrl;
          return;
        }
        throw new Error('لینک پرداخت دریافت نشد.');
      }

      await mockPayment(payload, session.user.accessToken);

      // Success
      router.push('/profile?payment=success');
    } catch (err: any) {
      alert(
        'پرداخت ناموفق بود: ' + (err.response?.data?.message || 'خطای ناشناخته')
      );
    }
  };

  if (loading || !plan) {
    return (
      <div className='min-h-screen bg-[#141414] text-white flex items-center justify-center'>
        بارگذاری...
      </div>
    );
  }

  const basePrice = getBasePrice();
  const discountAmount = discountData ? discountData.calculatedDiscount : 0;
  // If plan has implicit discount relative to monthly, we could show that too, but let's stick to coupon discount for clarity
  const finalPrice = Math.max(0, basePrice - discountAmount);

  return (
    <div className='min-h-screen bg-[#141414] py-12 px-4 md:px-16 flex items-center justify-center'>
      <div className='max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8'>
        {/* Order Summary */}
        <div className='bg-[#191919] p-8 rounded-2xl border border-gray-800'>
          <h2 className='text-2xl font-bold text-white mb-6 border-b border-gray-700 pb-4'>
            خلاصه سفارش
          </h2>

          <div className='flex justify-between items-center mb-4'>
            <span className='text-gray-400'>طرح انتخابی</span>
            <span className='font-bold text-white text-lg'>{plan.name}</span>
          </div>

          <div className='flex justify-between items-center mb-4'>
            <span className='text-gray-400'>مدت زمان</span>
            <span className='text-white'>
              {duration === 12 ? 'یک ساله' : `${duration} ماهه`}
            </span>
          </div>

          <div className='flex justify-between items-center mb-4'>
            <span className='text-gray-400'>قیمت پایه</span>
            <span className='text-white'>
              {basePrice.toLocaleString('fa-IR')} تومان
            </span>
          </div>

          {discountAmount > 0 && (
            <div className='flex justify-between items-center mb-4 text-green-400'>
              <span>تخفیف</span>
              <span>- {discountAmount.toLocaleString('fa-IR')} تومان</span>
            </div>
          )}

          <div className='border-t border-gray-700 pt-4 mt-6 flex justify-between items-center'>
            <span className='text-xl font-bold text-white'>
              مبلغ قابل پرداخت
            </span>
            <span className='text-2xl font-bold text-[var(--primary)]'>
              {finalPrice.toLocaleString('fa-IR')} تومان
            </span>
          </div>

          <ul className='mt-8 space-y-2 text-sm text-gray-500'>
            {plan.features?.slice(0, 3).map((f: string, i: number) => (
              <li key={i} className='flex items-center gap-2'>
                <FaCheckCircle className='text-gray-600' /> {f}
              </li>
            ))}
          </ul>
        </div>

        {/* Coupon & Pay */}
        <div className='flex flex-col gap-6'>
          {/* Coupon Box */}
          <div className='bg-[#191919] p-6 rounded-2xl border border-gray-800'>
            <h3 className='text-white font-bold mb-4 flex items-center gap-2'>
              <FaTag className='text-[var(--primary)]' /> کد تخفیف
            </h3>
            <div className='flex gap-2'>
              <input
                type='text'
                placeholder='کد تخفیف دارید؟'
                className='bg-[#222] border border-gray-700 rounded-lg px-4 py-3 w-full text-white focus:border-[var(--primary)] focus:outline-none'
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              />
              <button
                onClick={handleApplyCoupon}
                disabled={couponStatus === 'validating' || !couponCode}
                className='bg-gray-700 hover:bg-gray-600 text-white px-6 rounded-lg font-bold disabled:opacity-50 transition'
              >
                {couponStatus === 'validating' ? '...' : 'اعمال'}
              </button>
            </div>
            {couponMessage && (
              <p
                className={`mt-2 text-sm ${
                  couponStatus === 'valid' ? 'text-green-500' : 'text-red-500'
                }`}
              >
                {couponMessage}
              </p>
            )}
          </div>

          {/* Payment Actions */}
          <div className='bg-[#191919] p-6 rounded-2xl border border-gray-800 text-center'>
            <p className='text-gray-400 text-sm mb-6'>
              {MOCK_PAYMENT_ENABLED || ZARINPAL_PAYMENT_ENABLED
                ? 'با کلیک بر روی دکمه پرداخت، به درگاه بانکی هدایت خواهید شد.'
                : PAYMENT_GATEWAY_INACTIVE_MESSAGE}
            </p>
            <button
              onClick={handlePayment}
              disabled={!MOCK_PAYMENT_ENABLED && !ZARINPAL_PAYMENT_ENABLED}
              className='w-full bg-[var(--primary)] hover:opacity-90 text-white font-bold py-4 rounded-xl text-lg shadow-lg shadow-red-900/20 transition transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100'
            >
              پرداخت آنلاین
            </button>

            <button
              onClick={() => router.back()}
              className='mt-4 text-gray-500 hover:text-white text-sm flex items-center justify-center gap-1 w-full'
            >
              بازگشت به انتخاب پلن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
