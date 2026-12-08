import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuthedUserId } from '@/lib/auth/serverAuth';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Withdraw an application. Only the applicant who submitted it can do this, and it removes the
// application (the recruiter no longer sees it). The applicant can apply again afterwards.
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getAuthedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: application } = await supabase
      .from('applications')
      .select('id, applicant_id, application_method')
      .eq('id', params.id)
      .maybeSingle();

    if (!application || application.applicant_id !== userId) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }
    if (application.application_method !== 'in_app') {
      return NextResponse.json({ error: 'Only in-app applications can be withdrawn here' }, { status: 400 });
    }

    const { error } = await supabase.from('applications').delete().eq('id', params.id);
    if (error) {
      return NextResponse.json({ error: 'Failed to withdraw application' }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/applications/[id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
