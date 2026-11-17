import { NextRequest, NextResponse } from 'next/server';
import { getJobQuota } from '@/lib/services/jobQuotaService';
import { getAuthedUserId } from '@/lib/auth/serverAuth';

export async function GET(req: NextRequest) {
  try {
    const userId = await getAuthedUserId(req);

    if (!userId) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }

    const quota = await getJobQuota(userId);

    return NextResponse.json({
      canPublish: quota.canPublish,
      willUseCredit: quota.willUseCredit,
      activeCount: quota.activeCount,
      pendingCount: quota.pendingCount,
      used: quota.used,
      planCap: quota.unlimited ? null : quota.planCap,
      unlimited: quota.unlimited,
      subscriptionPlan: quota.subscriptionPlan,
      availableCredits: quota.availableCredits,
    });
  } catch (err: any) {
    console.error('check-limit error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
