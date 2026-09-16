import { Loader } from "@/components/loader";

export default function Loading() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-app-bg">
      <Loader />
    </main>
  );
}
