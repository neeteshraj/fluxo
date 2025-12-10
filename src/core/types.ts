/**
 * Generic map for metadata that flows with a pipeline execution.
 * Keys should be small, stable strings; values can be any serializable data you need.
 */
export type ContextMeta = Record<string, unknown>;

/**
 * Arbitrary scratchpad for middlewares/plugins to share transient data during a run.
 * Unlike `meta`, content here is typically not persisted nor considered part of the public API.
 */
export type ContextBag = Record<string, unknown>;

/**
 * Runtime context passed to every middleware and plugin hook for a single pipeline run.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 */
export interface PipelineContext<
    I = unknown,
    O = unknown,
    M extends ContextMeta = ContextMeta
> {
    /** Input passed to the pipeline by the caller. */
    input: I;

    /** Output produced by the pipeline. */
    output: O;

    /** Metadata bag for middlewares/plugins. */
    meta: M;

    /** Unique identifier for this run (useful for logs/traces). */
    id: string;

    /** Arbitrary bag for middlewares to attach/share transient data. */
    bag: ContextBag;
}

/**
 * Function that advances the pipeline to the next middleware.
 * Must be awaited by middlewares to ensure proper sequencing.
 */
export type NextFn = () => Promise<void>;

/**
 * Pipeline middleware. Receives the mutable `ctx` and a `next` function to call the rest of the chain.
 *
 * Middlewares can read/modify `ctx.input`, `ctx.output`, and `ctx.meta`, and should `await next()`
 * to pass control forward. They may also short‑circuit by not calling `next`.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 */
export type Middleware<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> = (
    ctx: PipelineContext<I, O, M>,
    next: NextFn
) => Promise<void>;

/**
 * Plugin API for observing and reacting to pipeline lifecycle events.
 * All hooks are optional; implement the ones you need.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 */
export interface Plugin<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> {
    /** Descriptive plugin name (used in diagnostics/logs). */
    name: string;

    /** Called once when the pipeline instance is created. */
    onInit?(pipelineName: string): void | Promise<void>;

    /** Called before a `run` starts. */
    onBeforeRun?(ctx: PipelineContext<I, O, M>): void | Promise<void>;

    /** Called after a `run` completes (success or after middlewares finish). */
    onAfterRun?(ctx: PipelineContext<I, O, M>): void | Promise<void>;

    /** Called before invoking middleware at `index`. */
    onBeforeStep?(ctx: PipelineContext<I, O, M>,
                  index: number,
                  mw: Middleware<I, O, M>): void | Promise<void>;

    /** Called after invoking middleware at `index`. */
    onAfterStep?(ctx: PipelineContext<I, O, M>,
                 index: number,
                 mw: Middleware<I, O, M>): void | Promise<void>;

    /** Called if any middleware throws or rejects with an error. */
    onError?(ctx: PipelineContext<I, O, M>, error: unknown): void | Promise<void>;
}

/**
 * Options used when creating a `Pipeline`.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 */
export interface PipelineOptions<I=unknown, O=unknown, M extends ContextMeta=ContextMeta> {
    /** Optional human‑readable pipeline name (used in logs/diagnostics). */
    name?: string;
    /** Plugins to attach at creation time, in registration order. */
    plugins?: Plugin<I, O, M>[];
}

/**
 * Chainable pipeline that processes input through middlewares and plugins.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 */
export interface Pipeline<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> {
    /** Human‑readable pipeline name. */
    readonly name: string;
    
    /** Register middleware; returns the same pipeline for chaining. */
    use(mw: Middleware<I, O, M>): Pipeline<I, O, M>;

    /** Register a plugin; returns the same pipeline for chaining. */
    plugin(plugin: Plugin<I, O, M>): Pipeline<I, O, M>;
    
    /** Execute the pipeline with the given input and optional initial metadata. */
    run(input: I, initialMeta?: Partial<M>): Promise<O>;
}