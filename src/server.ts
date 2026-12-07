import { CollaborationService } from "./application/use-cases/collaboration-service.ts";
import { ObservationService } from "./application/use-cases/observation-service.ts";
import { prisma } from "./infra/db/prisma.ts";
import { createApp } from "./interfaces/http/app.ts";

const port = Number(process.env.PORT ?? 3000);
const tokenSecret =
  process.env.AUTH_SECRET ?? "birdsearch-dev-secret-change-in-prod";

const observationService = new ObservationService(prisma);
const collaborationService = new CollaborationService(prisma);

const app = createApp({
  prisma,
  observationService,
  collaborationService,
  tokenSecret,
});

app.listen(port, () => {
  console.log(`BirdSearch API rodando em http://localhost:${port}`);
});