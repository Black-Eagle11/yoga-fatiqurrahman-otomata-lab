// lib/presentation/provider/top_rated_tv_notifier.dart
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/usecases/get_top_rated_tv.dart';
import 'package:flutter/foundation.dart';

class TopRatedTvNotifier extends ChangeNotifier {
  TopRatedTvNotifier({required this.getTopRatedTv});

  final GetTopRatedTv getTopRatedTv;

  RequestState _state = RequestState.empty;
  RequestState get state => _state;

  List<Tv> _tvList = <Tv>[];
  List<Tv> get tvList => _tvList;

  String _message = '';
  String get message => _message;

  Future<void> fetchTopRatedTv() async {
    _state = RequestState.loading;
    notifyListeners();

    final result = await getTopRatedTv.execute();

    result.fold(
      (failure) {
        _message = failure.message;
        _state = RequestState.error;
        notifyListeners();
      },
      (data) {
        _tvList = data;
        _state = RequestState.loaded;
        notifyListeners();
      },
    );
  }
}
