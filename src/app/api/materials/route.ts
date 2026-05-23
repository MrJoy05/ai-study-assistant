import { NextResponse } from "next/server";
import { listLocalMaterials } from "@/lib/material-store";
import {
  accessTokenFromRequest,
  isNhostAuthExpiredError,
  isNhostSchemaError,
  isServerNhostConfigured,
  listNhostStudyMaterials
} from "@/lib/nhost-db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const accessToken = accessTokenFromRequest(request);
    const localMaterials = await listLocalMaterials();

    if (!accessToken || !isServerNhostConfigured()) {
      return NextResponse.json({ materials: localMaterials });
    }

    const materials = await listNhostStudyMaterials(accessToken);
    const seen = new Set<string>();
    const mergedMaterials = [...materials, ...localMaterials].filter((material) => {
      const key = material.id || `${material.title}-${material.createdAt}`;

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });

    return NextResponse.json({ materials: mergedMaterials });
  } catch (error) {
    if (isNhostSchemaError(error)) {
      console.warn("Nhost schema is not ready; using local material library.");
      return NextResponse.json({ materials: await listLocalMaterials() });
    }

    if (isNhostAuthExpiredError(error)) {
      console.warn("Nhost session expired; using local material library.");
      return NextResponse.json({ materials: await listLocalMaterials() });
    }

    console.error("Material list failed", error);
    const message =
      error instanceof Error ? error.message : "No se pudo cargar la biblioteca.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
