const { calculateBill } = require('../services/billService');

const sample = {
    monthlyRent: 2500000,
    electricityOld: 120,
    electricityNew: 160,
    electricityRate: 3500,
    waterOld: 30,
    waterNew: 35,
    waterRate: 20000,
    serviceFee: 100000
};

describe('Bill Service - Tính hóa đơn', () => {

    test('Tính đúng hóa đơn mẫu', () => {
        const bill = calculateBill(sample);

        expect(bill.electricity.usage).toBe(40);
        expect(bill.electricity.amount).toBe(140000);

        expect(bill.water.usage).toBe(5);
        expect(bill.water.amount).toBe(100000);

        expect(bill.totalAmount).toBe(2840000);
    });

    test('Không sử dụng điện nước thì tiền sử dụng bằng 0', () => {
        const bill = calculateBill({
            ...sample,
            electricityNew: 120,
            waterNew: 30
        });

        expect(bill.electricity.amount).toBe(0);
        expect(bill.water.amount).toBe(0);
        expect(bill.totalAmount).toBe(2600000);
    });

    test('Chặn chỉ số điện mới nhỏ hơn cũ', () => {
        expect(() => calculateBill({
            ...sample,
            electricityNew: 100
        })).toThrow('Chỉ số điện mới không được nhỏ hơn chỉ số cũ');
    });

    test('Chặn chỉ số nước mới nhỏ hơn cũ', () => {
        expect(() => calculateBill({
            ...sample,
            waterNew: 20
        })).toThrow('Chỉ số nước mới không được nhỏ hơn chỉ số cũ');
    });

    test('Chặn giá thuê âm', () => {
        expect(() => calculateBill({
            ...sample,
            monthlyRent: -1000
        })).toThrow();
    });

    test('Chặn chỉ số điện không nguyên', () => {
        expect(() => calculateBill({
            ...sample,
            electricityNew: 160.5
        })).toThrow();
    });

    test('Chặn đơn giá không hợp lệ', () => {
        expect(() => calculateBill({
            ...sample,
            electricityRate: '3500'
        })).toThrow();
    });

    test('Chặn tổng tiền vượt giới hạn số nguyên an toàn', () => {
        expect(() => calculateBill({
            ...sample,
            monthlyRent: Number.MAX_SAFE_INTEGER
        })).toThrow('Số tiền vượt quá giới hạn tính toán an toàn');
    });

    test('Cho phép đơn giá điện lẻ (3.5) và làm tròn đến đồng', () => {
        const bill = calculateBill({
            ...sample,
            electricityNew: 161,
            electricityRate: 3.5
        });

        expect(bill.electricity.rate).toBe(3.5);
        expect(bill.electricity.amount).toBe(144);
        expect(bill.totalAmount).toBe(2500000 + 144 + 100000 + 100000);
    });

    test('Tổng luôn bằng tổng các dòng đã làm tròn', () => {
        const bill = calculateBill({
            ...sample,
            electricityRate: 3.3,
            waterRate: 19999.5,
            serviceFee: 100000.4
        });

        expect(bill.totalAmount).toBe(
            bill.rentAmount +
            bill.electricity.amount +
            bill.water.amount +
            bill.serviceAmount
        );
        expect(Number.isInteger(bill.totalAmount)).toBe(true);
    });

    test('Chặn đơn giá âm hoặc không hữu hạn', () => {
        expect(() => calculateBill({ ...sample, waterRate: -1 })).toThrow();
        expect(() => calculateBill({ ...sample, waterRate: NaN })).toThrow();
        expect(() => calculateBill({ ...sample, waterRate: Infinity })).toThrow();
    });
});