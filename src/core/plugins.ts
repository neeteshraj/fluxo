import {
    PipelineContext,
    Middleware,
    Plugin,
    ContextMeta,
} from "./types";

/**
 * Create a console logger plugin that traces pipeline lifecycle events.
 *
 * Useful for debugging and examples: prints messages on init, run start/end,
 * before/after each step, and on error.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 * @param name Optional plugin name shown in logs (default: "console-logger").
 * @returns A {@link Plugin} that logs lifecycle events to the console.
 */
export function createConsoleLoggerPlugin<
    I = unknown,
    O = unknown,
    M extends ContextMeta = ContextMeta
>(name = "console-logger"): Plugin<I, O, M> {
    return {
        name,

        /** Called once when the pipeline instance is created. */
        onInit(pipelineName) {
            console.log(`[${name}] initialized for pipeline "${pipelineName}"`);
        },

        /** Called before a `run` starts. */
        onBeforeRun(ctx: PipelineContext<I, O, M>) {
            console.log(`[${name}] run start`, {id: ctx.id});
        },

        /** Called after a `run` completes. */
        onAfterRun(ctx: PipelineContext<I, O, M>) {
            console.log(`[${name}] run end`, {id: ctx.id});
        },

        /** Called before invoking middleware at `index`. */
        onBeforeStep(
            ctx: PipelineContext<I, O, M>,
            index: number,
            _mw: Middleware<I, O, M>
        ) {
            console.log(`[${name}] step ${index} start`, {id: ctx.id});
        },

        /** Called after invoking middleware at `index`. */
        onAfterStep(
            ctx: PipelineContext<I, O, M>,
            index: number,
            _mw: Middleware<I, O, M>
        ) {
            console.log(`[${name}] step ${index} end`, {id: ctx.id});
        },

        /** Called if any middleware throws or rejects with an error. */
        onError(ctx, error) {
            console.error(`[${name}] error in run ${ctx.id}:`, error);
        },
    };
}
