import { NextRequest } from 'next/server';
import { dispatch } from '@/server/api';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Ctx = { params: Promise<{ path: string[] }> };
const h = async (req: NextRequest, { params }: Ctx) => dispatch(req, (await params).path);
export { h as GET, h as POST, h as PUT, h as PATCH, h as DELETE };
