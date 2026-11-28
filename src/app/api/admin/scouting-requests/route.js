import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { ScoutingRequest } from "@/lib/schemas";
import { requireRole } from "@/lib/oauth";
import { scoutingRequestStatuses } from "@/lib/scoutingOptions";

function authorizationResponse(error) {
  if (error.message === "Authentication required") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (error.message === "Role admin required") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }
  return null;
}

export async function GET() {
  try {
    await requireRole("admin");
    await dbConnect();
    const requests = await ScoutingRequest.find({}).sort({ createdAt: -1 }).lean();
    return NextResponse.json(
      requests.map((record) => {
        const { _id, ...request } = record;
        delete request.__v;
        return { ...request, id: _id.toString() };
      }),
    );
  } catch (error) {
    const response = authorizationResponse(error);
    if (response) return response;
    console.error("Error fetching scouting requests:", error);
    return NextResponse.json({ error: "Failed to fetch scouting requests." }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const admin = await requireRole("admin");
    const payload = await request.json();
    if (!payload || typeof payload !== "object" || typeof payload.id !== "string") {
      return NextResponse.json({ error: "A valid request ID is required." }, { status: 400 });
    }

    const updates = {};
    if (Object.hasOwn(payload, "status")) {
      if (!scoutingRequestStatuses.includes(payload.status)) {
        return NextResponse.json({ error: "Choose a valid request status." }, { status: 400 });
      }
      updates.status = payload.status;
    }
    if (Object.hasOwn(payload, "adminNotes")) {
      if (typeof payload.adminNotes !== "string" || payload.adminNotes.length > 3000) {
        return NextResponse.json({ error: "Notes must be 3,000 characters or fewer." }, { status: 400 });
      }
      updates.adminNotes = payload.adminNotes.trim();
    }
    if (!Object.keys(updates).length) {
      return NextResponse.json({ error: "There are no valid changes to save." }, { status: 400 });
    }

    updates.updatedAt = new Date();
    updates.updatedBy = admin.id;
    await dbConnect();
    const updated = await ScoutingRequest.findByIdAndUpdate(
      payload.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) {
      return NextResponse.json({ error: "Scouting request not found." }, { status: 404 });
    }

    const { _id, ...details } = updated;
    delete details.__v;
    return NextResponse.json({ ...details, id: _id.toString() });
  } catch (error) {
    const response = authorizationResponse(error);
    if (response) return response;
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "A valid update is required." }, { status: 400 });
    }
    console.error("Error updating scouting request:", error);
    return NextResponse.json({ error: "Failed to update scouting request." }, { status: 500 });
  }
}
