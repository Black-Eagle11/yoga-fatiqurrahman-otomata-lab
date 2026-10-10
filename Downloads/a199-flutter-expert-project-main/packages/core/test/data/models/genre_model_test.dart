import 'package:ditonton/data/models/genre_model.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const tGenreModel = GenreModel(id: 1, name: 'Action');

  group('GenreModel', () {
    test('fromJson should return valid model', () {
      final jsonMap = <String, dynamic>{
        'id': 1,
        'name': 'Action',
      };

      final result = GenreModel.fromJson(jsonMap);

      expect(result, tGenreModel);
      expect(result.id, 1);
      expect(result.name, 'Action');
    });

    test('toJson should return proper json map', () {
      final result = tGenreModel.toJson();

      expect(result, <String, dynamic>{
        'id': 1,
        'name': 'Action',
      });
    });

    test('toEntity should return Genre entity', () {
      final result = tGenreModel.toEntity();

      expect(result, const Genre(id: 1, name: 'Action'));
      expect(result, isA<Genre>());
      expect(result.id, 1);
      expect(result.name, 'Action');
    });

    test('props should contain id and name', () {
      expect(tGenreModel.props, [1, 'Action']);
    });

    test('equatable: same values should be equal', () {
      const other = GenreModel(id: 1, name: 'Action');
      expect(other, tGenreModel);
      expect(other.hashCode, tGenreModel.hashCode);
    });

    test('equatable: different values should not be equal', () {
      const other = GenreModel(id: 2, name: 'Drama');
      expect(other == tGenreModel, false);
    });
  });
}
