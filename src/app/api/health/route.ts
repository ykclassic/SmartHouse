import { NextResponse } from "next/server";
export function GET(){return NextResponse.json({status:"ok",service:"smarthouse",database:"not_checked",authentication:"not_configured"});}