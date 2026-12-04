const formatterRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function normalisasiNominal(value: number | string): number {
  const nominal = Number(value);

  if (!Number.isFinite(nominal) || nominal < 0) {
    throw new TypeError("Nominal uang tidak valid.");
  }

  const hasil = Math.round(nominal);

  if (!Number.isSafeInteger(hasil)) {
    throw new RangeError("Nominal uang melebihi batas aman.");
  }

  return hasil;
}

export function formatRupiah(
  value: number | string | { toString(): string },
): string {
  return formatterRupiah.format(normalisasiNominal(Number(value)));
}

export function hitungSubtotal(
  items: Array<{
    harga: number | string;
    jumlah: number;
  }>,
): number {
  return items.reduce((total, item) => {
    if (!Number.isSafeInteger(item.jumlah) || item.jumlah < 1) {
      throw new TypeError("Jumlah produk tidak valid.");
    }

    const harga = normalisasiNominal(item.harga);
    const subtotalItem = harga * item.jumlah;

    if (!Number.isSafeInteger(subtotalItem)) {
      throw new RangeError("Subtotal melebihi batas aman.");
    }

    const hasil = total + subtotalItem;

    if (!Number.isSafeInteger(hasil)) {
      throw new RangeError("Total belanja melebihi batas aman.");
    }

    return hasil;
  }, 0);
}
