import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { addProduct } from "@/application/products";
import {
  getProjectDetail,
  listProjects,
} from "@/application/projects";
import {
  addReview,
  addSpecification,
  getResearchDetail,
  submitProposal,
} from "@/application/research";
import type { ApplicationActor } from "@/application/actor";
import { AppError } from "@/shared/errors";

const nullableText = z.string().nullable().optional();

const sourceSchema = z.object({
  url: z.string().min(1),
  title: nullableText,
  publisher: nullableText,
  retrievedAt: nullableText,
  note: nullableText,
});

function toolResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

async function run(tool: () => Promise<unknown>) {
  try {
    return toolResult(await tool());
  } catch (error) {
    if (error instanceof AppError) {
      return {
        isError: true,
        content: [{ type: "text" as const, text: error.message }],
      };
    }
    throw error;
  }
}

export function createKeariMcpServer(actor: ApplicationActor): McpServer {
  const server = new McpServer({ name: "keari", version: "0.1.0" });

  server.registerTool(
    "list_projects",
    {
      title: "List projects",
      description: "List projects accessible to this agent.",
    },
    () => run(() => listProjects(actor, { scope: "all" })),
  );

  server.registerTool(
    "get_project_context",
    {
      title: "Get project context",
      description: "Read a project with products, requirements, research and proposals.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    ({ projectId }) =>
      run(async () => {
        const project = await getProjectDetail(actor, projectId);
        const research = project.permissions["requirement.read"]
          ? await getResearchDetail(actor, projectId)
          : null;
        return { project, research };
      }),
  );

  server.registerTool(
    "add_product",
    {
      title: "Add product",
      description: "Add a candidate product to a project.",
      inputSchema: z.object({
        projectId: z.string(),
        name: z.string(),
        brand: nullableText,
        model: nullableText,
        variant: nullableText,
        description: nullableText,
        sourceUrl: nullableText,
        imageUrl: nullableText,
        targetAmount: nullableText,
        targetCurrency: nullableText,
      }),
    },
    ({ projectId, ...input }) => run(() => addProduct(actor, { ...input, projectId })),
  );

  server.registerTool(
    "add_research_fact",
    {
      title: "Add research fact",
      description: "Add a sourced specification claim to a product.",
      inputSchema: z.object({
        projectId: z.string(),
        productId: z.string(),
        label: z.string(),
        value: z.string(),
        unit: nullableText,
        note: nullableText,
        source: sourceSchema.optional(),
        reason: nullableText,
      }),
    },
    ({ projectId, ...input }) => run(() => addSpecification(actor, projectId, input)),
  );

  server.registerTool(
    "add_research_review",
    {
      title: "Add research review",
      description: "Add a sourced review for a product or project.",
      inputSchema: z.object({
        projectId: z.string(),
        productId: nullableText,
        title: z.string(),
        summary: nullableText,
        observations: nullableText,
        limitations: nullableText,
        source: sourceSchema,
        reason: nullableText,
      }),
    },
    ({ projectId, ...input }) => run(() => addReview(actor, projectId, input)),
  );

  server.registerTool(
    "submit_research_proposal",
    {
      title: "Submit research proposal",
      description:
        "Submit a candidate, qualification or finding proposal for human review.",
      inputSchema: z.object({
        projectId: z.string(),
        kind: z.enum(["candidate", "qualification", "finding"]),
        productId: nullableText,
        title: z.string(),
        rationale: nullableText,
        payload: z.record(z.string(), z.unknown()),
        source: sourceSchema.optional(),
        reason: nullableText,
      }),
    },
    ({ projectId, ...input }) => run(() => submitProposal(actor, projectId, input)),
  );

  return server;
}
