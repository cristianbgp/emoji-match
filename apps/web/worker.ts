interface FetchBinding { fetch(request: Request): Promise<Response> }
export interface WebWorkerEnv { API: FetchBinding; ASSETS: FetchBinding }

export default {
  fetch(request: Request, env: WebWorkerEnv): Promise<Response> {
    const path = new URL(request.url).pathname;
    return path === "/api" || path.startsWith("/api/")
      ? env.API.fetch(request)
      : env.ASSETS.fetch(request);
  },
};
