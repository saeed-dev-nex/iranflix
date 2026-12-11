'use client';

import React, { useEffect, useState } from 'react';
import OnboardingWizard from './OnboardingWizard';
import { useSession } from 'next-auth/react';

const OnboardingCheck = () => {
  const { data: session } = useSession();
  const [showWizard, setShowWizard] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const checkUser = async () => {
      // @ts-ignore
      const token = session?.user?.accessToken;

      if (!token) {
        setChecked(true);
        return;
      }

      try {
        const res = await fetch('http://localhost:5000/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (data.success && data.data && !data.data.isOnboarded) {
          setShowWizard(true);
        }
      } catch (error) {
        console.error('Auth Check Error', error);
      } finally {
        setChecked(true);
      }
    };

    if (session !== undefined) {
      checkUser();
    }
  }, [session]);

  if (!showWizard) return null;

  return <OnboardingWizard onComplete={() => setShowWizard(false)} />;
};

export default OnboardingCheck;
