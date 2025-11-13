// app/page.tsx
import PushupCounter from "../components/PushupCounter"; // Changed this line

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-12 bg-gray-800">
      <h1 className="text-4xl font-bold text-white mb-8">
        AI Pushup Form Corrector
      </h1>
      <div className="w-full max-w-4xl">
        <PushupCounter />
      </div>
    </main>
  );
}