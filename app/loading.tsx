import Image from 'next/image';

export default function Loading() {
  return (
    <main className="site-loading" role="status" aria-label="Loading Hazzart">
      <Image src="/hazzart-loader.gif" alt="" width={96} height={96} priority unoptimized />
      <span>Curating the gallery</span>
    </main>
  );
}
