// Node 测试加载器：剥离浏览器缓存用的 ?v= 查询参数，使测试直接读取真实源文件
export async function resolve(specifier, context, nextResolve) {
  if (specifier.includes("?v=")) {
    return nextResolve(specifier.split("?")[0], context);
  }
  return nextResolve(specifier, context);
}
