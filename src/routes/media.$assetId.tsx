import {createFileRoute} from "@tanstack/react-router";
export const Route=createFileRoute("/media/$assetId")({server:{handlers:{GET:async({params})=>(await import("../server/member-media")).read(params.assetId)}}});
