// ignore_for_file: prefer_const_constructors
import 'package:ditonton/common/failure.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Failure', () {
    group('ServerFailure', () {
      test('should return correct props and equality', () {
        // Kita tidak pakai const agar coverage terhitung (runtime execution)
        final failure1 = ServerFailure('Server Error');
        final failure2 = ServerFailure('Server Error');

        expect(failure1, failure2);
        expect(failure1.message, 'Server Error');
        expect(failure1.props, ['Server Error']);
      });
    });

    group('ConnectionFailure', () {
      test('should return correct props and equality', () {
        final failure1 = ConnectionFailure('No Internet');
        final failure2 = ConnectionFailure('No Internet');

        expect(failure1, failure2);
        expect(failure1.message, 'No Internet');
        expect(failure1.props, ['No Internet']);
      });
    });

    group('DatabaseFailure', () {
      test('should return correct props and equality', () {
        final failure1 = DatabaseFailure('DB Error');
        final failure2 = DatabaseFailure('DB Error');

        expect(failure1, failure2);
        expect(failure1.message, 'DB Error');
        expect(failure1.props, ['DB Error']);
      });
    });
  });
}
