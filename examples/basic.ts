import { createPipeline } from "../src/core/pipeline";
import { createConsoleLoggerPlugin } from "../src/core/plugins";

type Input = { name: string };
type Output = { greeting: string };
type Meta = { startTime?: number };

async function main(): Promise<void> {
    const pipeline = createPipeline<Input, Output, Meta>({
        name: "hello-pipeline",
        plugins: [createConsoleLoggerPlugin<Input, Output, Meta>()],
    });

    pipeline
        .use(async (ctx, next) => {
            ctx.meta.startTime = Date.now();
            await next();
        })
        .use(async (ctx, next) => {
            if (!ctx.input.name) {
                throw new Error("name is required");
            }
            await next();
        })
        .use(async (ctx) => {
            ctx.output = {
                greeting: `Hello, ${ctx.input.name}!`,
            };
        });

    const result = await pipeline.run({ name: "World" });
    console.log("Result:", result);
}

void main();
