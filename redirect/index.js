export default {
  fetch(request) {
    const { pathname, search } = new URL(request.url);
    return new Response(null, {
      status: 308,
      headers: {
        Location: `https://www.eramweb.dev${pathname}${search}`,
        "Strict-Transport-Security": "max-age=63072000",
      },
    });
  },
};
