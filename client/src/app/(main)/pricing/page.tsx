'use client';

import { FaCheck } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { mockPayment, getSubscriptionPlans } from '@/lib/api';
import { MOCK_PAYMENT_ENABLED } from '@/lib/apiBase';
import { useState, useEffect } from 'react';

// Visual styles mapping (Client-side control for aesthetics)
const PLAN_STYLES: Record<string, any> = {
  Free: {
    color: '#A0A0B0',
    gradient: 'linear-gradient(135deg, #A0A0B0 0%, #5E5E72 100%)',
    label: 'پایه (رایگان)',
  },
  Silver: {
    color: '#00CFDE',
    gradient: 'linear-gradient(135deg, #00CFDE 0%, #009EAA 100%)',
    label: 'نقره‌ای',
  },
  Gold: {
    color: '#FF9F43',
    gradient: 'linear-gradient(135deg, #FFC107 0%, #FF9800 100%)',
    label: 'طلایی',
  },
  Diamond: {
    color: '#A855F7',
    gradient: 'linear-gradient(135deg, #D500F9 0%, #651FFF 100%)',
    label: 'الماس (Diamond)',
  },
};

export default function PricingPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [duration, setDuration] = useState<1 | 3 | 6 | 12>(12); // Default to Annual
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await getSubscriptionPlans();
        if (response.success) {
          // Sort plans: Diamond, Gold, Silver, Free
          const order = ['Diamond', 'Gold', 'Silver', 'Free'];
          const sorted = response.data.sort(
            (a: any, b: any) => order.indexOf(a.id) - order.indexOf(b.id)
          );
          setPlans(sorted);
        }
      } catch (error) {
        console.error('Failed to fetch plans', error);
      } finally {
        setLoading(false);
      }
    };
    fetchPlans();
  }, []);

  const calculatePrice = (plan: any) => {
    // Backend sends monthly base price in 'price.monthly'
    // Logic should ideally match backend or use a dedicated 'calculatePrice' endpoint if precise
    // Here we replicate backend logic for instant UI feedback
    const basePrice = plan.price.monthly || 0;

    if (basePrice === 0) return 'رایگان';

    let termPrice = basePrice * duration;

    // Use exact server prices if available
    if (duration === 3 && plan.price.quarterly)
      termPrice = plan.price.quarterly;
    else if (duration === 6 && plan.price.semiannual)
      termPrice = plan.price.semiannual;
    else if (duration === 12 && plan.price.annual)
      termPrice = plan.price.annual;

    return `${termPrice.toLocaleString('fa-IR')} تومان`;
  };

  const handleSelectPlan = async (plan: any) => {
    if (plan.id === 'Free') {
      // Free plan logic existing...
      if (!session) return router.push('/login');
      // Free is the default plan; only the dev mock flow needs a call.
      if (!MOCK_PAYMENT_ENABLED) return router.push('/profile');
      try {
        await mockPayment({ planId: plan.id }, session.user.accessToken);
        router.push('/profile');
      } catch (error: any) {
        console.error('Failed to activate free plan', error);
        alert(
          error.response?.data?.message ||
            'فعال‌سازی پلن رایگان با خطا مواجه شد.'
        );
      }
    } else {
      // Redirect to Summary Page
      router.push(`/payment/summary?planId=${plan.id}&duration=${duration}`);
    }
  };

  // Sort plans again based on current duration bonuses for UI (Visual Priority)
  // Plans with bonuses for selected duration appear first (except Free maybe?)
  // Actually, standard tier order is usually preferred, but we can highlight them.
  // The user requested "Prioritized Display for Offers... displayed first".
  // Let's re-sort specifically for render if a bonus is active.
  const displayPlans = [...plans].sort((a, b) => {
    const hasBonusA = a.bonuses?.some(
      (bn: any) => bn.purchaseDuration === duration
    );
    const hasBonusB = b.bonuses?.some(
      (bn: any) => bn.purchaseDuration === duration
    );
    if (hasBonusA && !hasBonusB) return -1;
    if (!hasBonusA && hasBonusB) return 1;
    // Fallback to standard value order (High to Low or standard ID map)
    const order = ['Diamond', 'Gold', 'Silver', 'Free'];
    return order.indexOf(a.id) - order.indexOf(b.id);
  });

  if (loading) {
    return (
      <div className='bg-[#141414] min-h-screen flex items-center justify-center text-white'>
        <div className='animate-pulse'>در حال دریافت پلن‌ها...</div>
      </div>
    );
  }

  return (
    <div className='bg-[#141414] min-h-screen'>
      <div className='px-4 md:px-16 py-12'>
        <div className='text-center mb-8'>
          <h1 className='text-4xl font-bold text-white mb-4'>
            انتخاب پلن اشتراک
          </h1>
          <p className='text-gray-400'>
            بهترین پلن را متناسب با نیاز خود انتخاب کنید.
          </p>
        </div>

        <div className='flex justify-center gap-4 mb-12 flex-wrap'>
          {[1, 3, 6, 12].map((d) => (
            <button
              key={d}
              onClick={() => setDuration(d as 1 | 3 | 6 | 12)}
              className={`px-6 py-2 rounded-full font-bold transition ${
                duration === d
                  ? 'bg-[var(--primary)] text-white scale-110 shadow-lg'
                  : 'bg-[#222] text-gray-400 hover:bg-[#333]'
              }`}
            >
              {d === 1
                ? 'یک ماهه'
                : d === 12
                ? 'یک ساله (۲۰٪ تخفیف)'
                : `${d.toLocaleString('fa-IR')} ماهه (${
                    d === 3 ? '۱۰٪' : '۱۵٪'
                  } تخفیف)`}
            </button>
          ))}
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8'>
          {displayPlans.map((plan) => {
            const style = PLAN_STYLES[plan.id] || PLAN_STYLES.Free;
            const activeBonus = plan.bonuses?.find(
              (b: any) => b.purchaseDuration === duration
            );

            return (
              <div
                key={plan._id}
                className={`rounded-2xl overflow-hidden relative transform transition duration-300 hover:scale-105 hover:shadow-2xl flex flex-col ${
                  activeBonus
                    ? 'ring-2 ring-yellow-500 scale-105 shadow-[0_0_20px_rgba(234,179,8,0.3)]'
                    : ''
                }`}
                style={{
                  background: '#191919',
                  border: activeBonus ? 'none' : `1px solid ${style.color}40`,
                }}
              >
                {activeBonus && (
                  <div className='bg-yellow-500 text-black text-xs font-extrabold text-center py-1 absolute top-0 w-full z-10'>
                    پیشنهاد ویژه
                  </div>
                )}
                <div
                  className='p-6 text-center relative'
                  style={{ background: style.gradient }}
                >
                  <h3 className='text-2xl font-bold text-white mb-2 mt-2'>
                    {style.label || plan.name}
                  </h3>
                  {/* Show Description if available */}
                  <p className='text-white/80 text-sm px-2 mb-2 min-h-[40px] flex items-center justify-center'>
                    {plan.description || ''}
                  </p>
                  <p className='text-white/95 font-bold text-xl min-h-[28px] dir-rtl'>
                    {calculatePrice(plan)}
                  </p>
                </div>

                <div className='p-6 space-y-4 flex-grow flex flex-col'>
                  <ul className='space-y-3 flex-grow'>
                    {/* {plan.features?.map((feature: string, idx: number) => (
                      <li
                        key={idx}
                        className='flex items-start gap-3 text-sm text-gray-300'
                      >
                        <FaCheck className='text-green-500 mt-1 flex-shrink-0' />
                        <span>{feature}</span>
                      </li>
                    ))} */}
                    {/* Dynamic Constraints as Features */}
                    {plan.constraints && (
                      <>
                        <li className='flex items-start gap-3 text-sm text-gray-300'>
                          <FaCheck className='text-green-500 mt-1 flex-shrink-0' />
                          <span>
                            کیفیت پخش {plan.constraints.quality?.toUpperCase()}
                          </span>
                        </li>
                        <li className='flex items-start gap-3 text-sm text-gray-300'>
                          <FaCheck className='text-green-500 mt-1 flex-shrink-0' />
                          تعداد کاربران مجاز:
                          <span>
                            {plan.constraints.concurrentStreams} کاربر همزمان
                          </span>
                        </li>
                        <li className='flex items-start gap-3 text-sm text-gray-300'>
                          <FaCheck className='text-green-500 mt-1 flex-shrink-0' />
                          <span>
                            {' '}
                            تعدا پلی لیست :{' '}
                            {plan.constraints.maxPlaylists === -1
                              ? 'نامحدود'
                              : plan.constraints.maxPlaylists}{' '}
                          </span>
                        </li>
                        <li className='flex items-start gap-3 text-sm text-gray-300'>
                          <FaCheck className='text-green-500 mt-1 flex-shrink-0' />
                          سطح دسترسی
                          <ol className='list-disc list-inside mr-4'>
                            {plan.constraints.contentAccess?.map(
                              (c: any, index: number) => (
                                <li key={index}>
                                  {typeof c === 'string'
                                    ? c
                                    : c.label || c.value || ''}
                                </li>
                              )
                            )}
                          </ol>
                        </li>
                      </>
                    )}
                  </ul>

                  {/* Bonus Badge Logic */}
                  {activeBonus && (
                    <div className='bg-yellow-500/20 text-yellow-400 text-center py-2 rounded-lg text-sm font-bold mb-4 border border-yellow-500/50 flex flex-col'>
                      <span>🎁 جایزه خرید:</span>
                      <span>
                        + {activeBonus.rewardMonths} ماه اشتراک رایگان!
                      </span>
                    </div>
                  )}

                  <button
                    onClick={() => handleSelectPlan(plan)}
                    className='w-full mt-auto py-3 rounded-lg font-bold text-white transition duration-300 hover:opacity-90 shadow-md'
                    style={{ background: style.gradient }}
                  >
                    {plan.id === 'Free' ? 'فعالسازی رایگان' : 'انتخاب و ادامه'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Referral Footer */}
        <div className='mt-20 bg-[#191919] border border-gray-800 rounded-2xl p-8 max-w-4xl mx-auto text-center relative overflow-hidden'>
          <div className='absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500'></div>
          <h2 className='text-2xl font-bold text-white mb-4'>
            دوستانت رو دعوت کن، اشتراک رایگان بگیر!
          </h2>
          <p className='text-gray-400 mb-6 max-w-2xl mx-auto'>
            با دعوت هر یک از دوستان خود، ۱ روز اشتراک نقره‌ای هدیه بگیرید. در
            صورتی که دوست شما اشتراک خریداری کند، ۳ روز دیگر نیز به اشتراک شما
            اضافه خواهد شد!
            <br />
            <span className='text-xs opacity-70'>
              (سقف دریافت هدیه: ۱۰ نفر در هر دوره ۳ ماهه)
            </span>
          </p>
          <button
            onClick={() => router.push('/profile')}
            className='bg-white/10 hover:bg-white/20 text-white border border-white/30 px-8 py-2 rounded-full transition'
          >
            دریافت لینک دعوت
          </button>
        </div>
      </div>
    </div>
  );
}
