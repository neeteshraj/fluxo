import {randomUUID} from "crypto";
import {ContextMeta, Middleware, Pipeline, PipelineContext, PipelineOptions, Plugin} from "./types";
import {runWithContext} from "./context";

/**
 * Create a new chainable pipeline instance.
 *
 * The returned pipeline lets you register middlewares with `use()` and plugins with `plugin()`.
 * When `run()` is called, the input flows through middlewares in registration order while
 * plugins observe lifecycle events (`onBeforeRun`, `onBeforeStep`, `onAfterStep`, `onAfterRun`, `onError`).
 *
 * Internally, `run()` binds the execution to an async context via {@link runWithContext}, making
 * the current {@link PipelineContext} accessible to helpers using {@link getCurrentContext}.
 *
 * Error handling: if middleware throws/rejects, `onError` hooks are invoked in registration order,
 * and the error is rethrown. If no middleware sets `ctx.output`, `run()` throws at the end.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 * @param options Optional creation options such as a human‑readable `name` and initial `plugins`.
 * @returns A chainable {@link Pipeline} with `name`, `use`, `plugin`, and `run`.
 */
export function createPipeline<I = unknown, O = unknown, M extends ContextMeta = ContextMeta>(options: PipelineOptions<I, O, M> = {}): Pipeline<I, O, M> {
    const name = options.name ?? "pipeline";
    const middlewares: Middleware<I, O, M>[] = [];
    const plugins: Plugin<I, O, M>[] = [...(options.plugins ?? [])];

    const callPlugins = {
        async init(): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onInit) {
                    await plugin.onInit(name);
                }
            }
        },

        async beforeRun(ctx: PipelineContext<I, O, M>): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onBeforeRun) {
                    await plugin.onBeforeRun(ctx);
                }
            }
        },

        async afterRun(ctx: PipelineContext<I, O, M>): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onAfterRun) {
                    await plugin.onAfterRun(ctx);
                }
            }
        },

        async beforeStep(
            ctx: PipelineContext<I, O, M>,
            index: number,
            mw: Middleware<I, O, M>
        ): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onBeforeStep) {
                    await plugin.onBeforeStep(ctx, index, mw);
                }
            }
        },

        async afterStep(
            ctx: PipelineContext<I, O, M>,
            index: number,
            mw: Middleware<I, O, M>
        ): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onAfterStep) {
                    await plugin.onAfterStep(ctx, index, mw);
                }
            }
        },

        async error(ctx: PipelineContext<I, O, M>, error: unknown): Promise<void> {
            for (const plugin of plugins) {
                if (plugin.onError) {
                    await plugin.onError(ctx, error);
                }
            }
        }
    };

    void callPlugins.init();

    const pipeline: Pipeline<I, O, M> = {
        /** Human‑readable pipeline name. */
        get name(): string {
            return name;
        },

        /**
         * Register middleware to the end of the chain.
         *
         * Middlewares are executed in the order they are added. The middleware receives the
         * mutable {@link PipelineContext} and a `next()` function to progress the chain.
         *
         * @param mw The middleware to register.
         * @returns The same pipeline instance for chaining.
         */
        use(mw: Middleware<I, O, M>): Pipeline<I, O, M> {
            middlewares.push(mw);
            return pipeline;
        },

        /**
         * Register a plugin to observe lifecycle events.
         *
         * If the plugin exposes `onInit`, it will be called immediately with the pipeline name.
         *
         * @param plugin The plugin to register.
         * @returns The same pipeline instance for chaining.
         */
        plugin(plugin: Plugin<I, O, M>): Pipeline<I, O, M> {
            plugins.push(plugin);
            if (plugin.onInit) {
                void plugin.onInit(name);
            }
            return pipeline;
        },

        /**
         * Execute the pipeline with the provided input and optional initial metadata.
         *
         * The call creates a fresh {@link PipelineContext} with a unique `id`, binds it to the
         * current async call chain using {@link runWithContext}, and dispatches middlewares in order.
         *
         * Notes:
         * - Each middleware must `await next()` at most once; calling `next()` multiple times throws.
         * - If middleware throws/rejects, registered plugin `onError` hooks are invoked before the
         *   error is rethrown.
         * - At completion, if no middleware assigned `ctx.output`, an error is thrown.
         *
         * @param input The value to feed into the pipeline.
         * @param initialMeta Optional initial metadata bag merged into `ctx.meta`.
         * @returns A promise resolving to the pipeline output.
         */
        async run(input: I, initialMeta?: Partial<M>): Promise<O> {
            const ctx: PipelineContext<I, O, M> = {
                id: randomUUID(),
                input,
                output: undefined as unknown as O,
                meta: {...(initialMeta ?? {})} as M,
                bag: {}
            }

            const dispatch = async (index: number): Promise<void> => {
                if (index >= middlewares.length) {
                    return;
                }

                const mw = middlewares[index];

                await callPlugins.beforeStep(ctx, index, mw);
                let nextCalled = false;

                const next = async (): Promise<void> => {
                    if (nextCalled) {
                        throw new Error("next() called multiple times in a middleware");
                    }
                    nextCalled = true;
                    await dispatch(index + 1);
                }

                try {
                    await Promise.resolve(mw(ctx, next));
                } catch(error) {
                    await callPlugins.error(ctx, error);
                    throw error;
                } finally {
                    await callPlugins.afterStep(ctx, index, mw);
                }
            };

            return runWithContext(ctx, async()=>{
                await callPlugins.beforeRun(ctx);
                try{
                    await dispatch(0);
                } finally {
                    await callPlugins.afterRun(ctx);
                }

                if (ctx.output === undefined) {
                    throw new Error(`Pipeline "${name}" completed without setting ctx.output`);
                }

                return ctx.output;
            })
        }
    }
    return pipeline;
}