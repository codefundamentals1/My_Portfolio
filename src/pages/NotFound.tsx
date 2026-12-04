const NotFound = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="text-center">
        <p className="mb-3 font-mono text-sm text-primary">404</p>
        <h1 className="mb-6 text-3xl font-semibold tracking-tight text-foreground">
          This page doesn't exist.
        </h1>
        <a href="/" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Back to the homepage
        </a>
      </div>
    </div>
  );
};

export default NotFound;
