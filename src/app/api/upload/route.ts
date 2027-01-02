import { NextResponse } from "next/server";
import { galleryFolder } from "@/lib/gallery";
import { canAccessEvent, getCurrentPortalMember } from "@/lib/auth";
import { uploadImageToCloudinary } from "@/lib/cloudinary";

export async function POST(request: Request) {
  try {
    const member = await getCurrentPortalMember();
    if (!member) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const galleryId = formData.get("galleryEventId");
    let folder = String(formData.get("folder") ?? "mulearn-chn/events");
    if (galleryId !== null) {
      if (typeof galleryId !== "string" || !/^[a-z0-9-]{1,64}$/i.test(galleryId) ||
          !canAccessEvent(member, galleryId)) {
        return NextResponse.json({ error: "Cannot upload photos for this event." }, { status: 403 });
      }
      folder = galleryFolder(galleryId);
    } else if (!["mulearn-chn/events", "mulearn-chn/forms", "mulearn-chn/organizers"].includes(folder)) {
      return NextResponse.json({ error: "Invalid upload destination." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    const uploaded = await uploadImageToCloudinary(file, folder);
    return NextResponse.json(uploaded, { status: 201 });
  } catch (error) {
    const message = error instanceof Error && /^(Unsupported image type|Image exceeds)/.test(error.message)
      ? error.message : "Image upload failed. Please retry.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
