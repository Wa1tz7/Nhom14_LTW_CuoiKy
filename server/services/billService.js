
const isNonNegativeInteger = (value) =>
    Number.isSafeInteger(value) && value >= 0;

function calculateBill({
    monthlyRent,
    electricityOld,
    electricityNew,
    electricityRate,
    waterOld,
    waterNew,
    waterRate,
    serviceFee
}) {
    const values = {
        monthlyRent,
        electricityOld,
        electricityNew,
        electricityRate,
        waterOld,
        waterNew,
        waterRate,
        serviceFee
    };

    for (const [field, value] of Object.entries(values)) {
        if (!isNonNegativeInteger(value)) {
            throw new Error(`${field} phải là số nguyên không âm`);
        }
    }

    if (electricityNew < electricityOld) {
        throw new Error('Chỉ số điện mới không được nhỏ hơn chỉ số cũ');
    }

    if (waterNew < waterOld) {
        throw new Error('Chỉ số nước mới không được nhỏ hơn chỉ số cũ');
    }

    const electricityUsage = electricityNew - electricityOld;
    const waterUsage = waterNew - waterOld;

    const electricityAmount = electricityUsage * electricityRate;
    const waterAmount = waterUsage * waterRate;

    const totalAmount =
        monthlyRent +
        electricityAmount +
        waterAmount +
        serviceFee;

    if (![electricityAmount, waterAmount, totalAmount]
        .every(Number.isSafeInteger)) {
        throw new Error('Số tiền vượt quá giới hạn tính toán an toàn');
    }

    return {
        rentAmount: monthlyRent,

        electricity: {
            old: electricityOld,
            new: electricityNew,
            usage: electricityUsage,
            rate: electricityRate,
            amount: electricityAmount
        },

        water: {
            old: waterOld,
            new: waterNew,
            usage: waterUsage,
            rate: waterRate,
            amount: waterAmount
        },

        serviceAmount: serviceFee,
        totalAmount
    };
}

module.exports = { calculateBill };
