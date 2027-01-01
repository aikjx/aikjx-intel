// AIKJX 外部只读触发器：每 10 分钟调用一次 GitHub Actions workflow_dispatch。
// 只负责触发，不写任何数据、不提交、不部署；真正的采集/提交/部署由 daily-update.yml 唯一完成。
const API_VERSION = "2022-11-28";

async function dispatch(env) {
  const repo = env.GITHUB_REPO || "aikjx/aikjx-intel";
  const workflow = env.WORKFLOW_FILE || "daily-update.yml";
  const ref = env.GITHUB_REF || "main";
  const token = env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("GITHUB_TOKEN secret is not configured");
  }
  const url = `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "aikjx-dispatch-worker",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`workflow_dispatch failed: ${res.status} ${text.slice(0, 200)}`);
  }
  return { status: res.status, repo, workflow, ref };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      dispatch(env).then((r) => {
        console.log("aikjx dispatch ok", JSON.stringify(r), "cron:", event.cron);
      })
    );
  },

  async fetch() {
    return new Response("aikjx-dispatch: cron-only trigger for aikjx/aikjx-intel\n", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
